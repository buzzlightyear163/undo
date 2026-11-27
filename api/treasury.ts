import { ComputeBudgetProgram, PublicKey, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import BN from "bn.js";
import { LAUNCHPAD_PROGRAM, TxVersion, getMainLookupTableCache, getPdaPlatformId } from "@raydium-io/raydium-sdk-v2";
import { NATIVE_MINT, createBurnCheckedInstruction, createCloseAccountInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { UNDO } from "../shared/curve";
import { HttpError, connection, getPool, handle, isAdmin, pk, platformVaultFor, raydiumFor, rpcBatch, tokenCa, treasuryWallet, txToBase64 } from "./_lib/solana";
import { putJson, readJson } from "./_lib/store";
import { loadCoins, poolIdFor } from "./_lib/coins";
import { quote } from "./trade";

// The treasury: where the UNDO share of every fee lands, and where buybacks and burns are signed.
// Every burn listed here is read from the chain: a burn instruction signed by the treasury wallet.

type Burn = { sig: string; at: number | null; mint: string; amount: number };
type BurnLog = { newest: string | null; at: number; burns: Burn[] };

function keyOf(k: any): string {
  return typeof k === "string" ? k : k?.pubkey ?? "";
}

function burnsIn(tx: any, sig: string, treasury: string): Burn[] {
  if (!tx || tx.meta?.err) return [];
  const all = [...(tx.transaction?.message?.instructions || []), ...(tx.meta?.innerInstructions || []).flatMap((i: any) => i.instructions || [])];
  const out: Burn[] = [];
  for (const ix of all) {
    const t = ix?.parsed?.type;
    if ((ix?.program === "spl-token" || ix?.program === "spl-token-2022") && (t === "burn" || t === "burnChecked")) {
      const info = ix.parsed.info || {};
      if (keyOf(info.authority) !== treasury && keyOf(info.multisigAuthority) !== treasury) continue;
      const amount = Number(info.tokenAmount?.uiAmount ?? (info.amount ? Number(info.amount) / 1e6 : 0));
      if (info.mint && amount > 0) out.push({ sig, at: tx.blockTime ?? null, mint: info.mint, amount });
    }
  }
  return out;
}

async function refreshBurns(treasury: string): Promise<BurnLog> {
  const prev = (await readJson<BurnLog>("burns.json")) ?? { newest: null, at: 0, burns: [] };
  if (Date.now() - prev.at < 30_000) return prev;
  const [sigs] = await rpcBatch<{ signature: string; err: unknown }[]>([
    { method: "getSignaturesForAddress", params: [treasury, { limit: 300, ...(prev.newest ? { until: prev.newest } : {}) }] },
  ]);
  const fresh = (sigs || []).filter((s) => !s.err);
  if (!fresh.length) {
    const v = { ...prev, at: Date.now() };
    await putJson("burns.json", v);
    return v;
  }
  const txs = await rpcBatch<any>(fresh.slice(0, 120).map((s) => ({ method: "getTransaction", params: [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }] })));
  const found: Burn[] = [];
  fresh.slice(0, 120).forEach((s, i) => found.push(...burnsIn(txs[i], s.signature, treasury)));
  const v: BurnLog = { newest: fresh[0].signature, at: Date.now(), burns: [...found, ...prev.burns].slice(0, 500) };
  await putJson("burns.json", v);
  return v;
}

async function status() {
  const treasury = treasuryWallet();
  const admin = (process.env.PLATFORM_ADMIN || "").trim();
  const conn = connection();
  let balanceSol: number | null = null;
  let unclaimedFeesSol: number | null = null;
  let log: BurnLog = { newest: null, at: 0, burns: [] };
  if (treasury) {
    const [bal, burns] = await Promise.all([conn.getBalance(new PublicKey(treasury)).catch(() => null), refreshBurns(treasury).catch(() => null)]);
    balanceSol = bal == null ? null : bal / 1e9;
    if (burns) log = burns;
  }
  if (admin) {
    try {
      const platformId = getPdaPlatformId(LAUNCHPAD_PROGRAM, new PublicKey(admin)).publicKey;
      unclaimedFeesSol = (await conn.getTokenAccountBalance(platformVaultFor(platformId))).value.uiAmount || 0;
    } catch {
      unclaimedFeesSol = 0;
    }
  }
  // Totals per coin, with names from LaunchLab.
  const per = new Map<string, number>();
  for (const b of log.burns) per.set(b.mint, (per.get(b.mint) || 0) + b.amount);
  const rows = await loadCoins(Array.from(per.keys())).catch(() => []);
  const ca = tokenCa();
  const totals = Array.from(per.entries())
    .map(([mint, amount]) => {
      const r = rows.find((x) => x.mint === mint);
      return { mint, amount, share: amount / 1e9, name: r?.name || "", symbol: r?.symbol || "", image: r?.image || null, isUndoToken: mint === ca };
    })
    .sort((a, b) => b.share - a.share);
  return {
    at: Date.now(),
    treasury,
    admin: admin || null,
    balanceSol,
    unclaimedFeesSol,
    fees: { protocol: UNDO.protocolFee, platform: UNDO.platformFee, split: UNDO.split },
    burns: log.burns.slice(0, 100).map((b) => {
      const r = rows.find((x) => x.mint === b.mint);
      return { ...b, symbol: r?.symbol || "", name: r?.name || "", isUndoToken: b.mint === ca };
    }),
    totals,
  };
}

async function compile(owner: PublicKey, ixs: any[]) {
  const conn = connection();
  const [luts, { blockhash, lastValidBlockHeight }] = await Promise.all([getMainLookupTableCache(conn), conn.getLatestBlockhash("confirmed")]);
  const instructions = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 300_000 }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 30_000 }),
    ...ixs.filter((ix: any) => !ix.programId.equals(ComputeBudgetProgram.programId)),
  ];
  const tx = new VersionedTransaction(new TransactionMessage({ payerKey: owner, recentBlockhash: blockhash, instructions }).compileToV0Message(Object.values(luts)));
  return { tx, lastValidBlockHeight };
}

// Buyback: on the curve through LaunchLab, after bonding through Raydium's swap API.
async function buybackTx(owner: PublicKey, mint: string, sol: number) {
  if (!(sol > 0 && sol <= 50)) throw new HttpError(400, "Buy back between 0 and 50 SOL at a time.");
  const lamports = new BN(Math.floor(sol * 1e9));
  const pool = await getPool(poolIdFor(mint));
  if (pool && pool.status === 0) {
    const q = await quote(mint, "buy", lamports);
    const raydium = await raydiumFor(owner);
    const res = await raydium.launchpad.buyToken({
      programId: LAUNCHPAD_PROGRAM,
      mintA: q.mint,
      poolInfo: q.pool,
      configInfo: q.cfg,
      platformFeeRate: q.fees.platformFeeRate,
      buyAmount: lamports,
      minMintAAmount: q.out.muln(99).divn(100),
      txVersion: TxVersion.V0,
      skipCheckMintA: true,
    });
    const { tx, lastValidBlockHeight } = await compile(owner, res.builder.allInstructions);
    return { tx: txToBase64(tx), lastValidBlockHeight, route: "curve", outTokens: Number(q.out.toString()) / 1e6 };
  }
  const host = "https://transaction-v1.raydium.io";
  const c = await fetch(`${host}/compute/swap-base-in?inputMint=${NATIVE_MINT.toBase58()}&outputMint=${mint}&amount=${lamports.toString()}&slippageBps=100&txVersion=V0`);
  const swap: any = await c.json();
  if (!swap?.success) throw new HttpError(502, "Raydium could not route this buyback right now.");
  const t = await fetch(`${host}/transaction/swap-base-in`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ computeUnitPriceMicroLamports: "30000", swapResponse: swap, txVersion: "V0", wallet: owner.toBase58(), wrapSol: true, unwrapSol: false }),
  });
  const built: any = await t.json();
  const b64 = built?.data?.[0]?.transaction;
  if (!b64) throw new HttpError(502, "Raydium did not return a swap transaction.");
  const { lastValidBlockHeight } = await connection().getLatestBlockhash("confirmed");
  return { tx: b64, lastValidBlockHeight, route: "pool", outTokens: Number(swap.data?.outputAmount || 0) / 1e6 };
}

// Burn: everything the treasury holds of a coin, then close the empty account to get the rent back.
async function burnTx(owner: PublicKey, mintStr: string) {
  const mint = new PublicKey(mintStr);
  const ata = getAssociatedTokenAddressSync(mint, owner);
  const bal = await connection().getTokenAccountBalance(ata).catch(() => null);
  const raw = BigInt(bal?.value.amount || "0");
  if (raw <= 0n) throw new HttpError(400, "The treasury holds none of this coin. Buy back first.");
  const decimals = bal?.value.decimals ?? 6;
  const { tx, lastValidBlockHeight } = await compile(owner, [
    createBurnCheckedInstruction(ata, mint, owner, raw, decimals),
    createCloseAccountInstruction(ata, owner, owner),
  ]);
  return { tx: txToBase64(tx), lastValidBlockHeight, amount: Number(raw) / 10 ** decimals };
}

// GET: treasury balance, unclaimed fees and every burn.
// POST {owner, step:"buyback", mint, sol} or {owner, step:"burn", mint}: a transaction for the treasury wallet to sign.
export default handle(async (req, res) => {
  if (req.method === "GET") {
    res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=60");
    return status();
  }
  res.setHeader("Cache-Control", "no-store");
  const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const owner = pk(b?.owner, "owner");
  if (!isAdmin(owner.toBase58())) throw new HttpError(403, "Only the treasury wallet can do this.");
  const mint = pk(b.mint, "mint").toBase58();
  if (b.step === "buyback") return buybackTx(owner, mint, Number(b.sol));
  if (b.step === "burn") return burnTx(owner, mint);
  throw new HttpError(400, "Unknown step");
});
