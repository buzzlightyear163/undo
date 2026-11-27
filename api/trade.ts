import { ComputeBudgetProgram, PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import BN from "bn.js";
import { Curve, LAUNCHPAD_PROGRAM, PlatformConfig, TxVersion, getMainLookupTableCache } from "@raydium-io/raydium-sdk-v2";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { HttpError, connection, getConfigInfo, getPool, handle, pk, raydiumFor, txToBase64 } from "./_lib/solana";
import { poolIdFor } from "./_lib/coins";

// Buy on a coin's curve, or undo: sell back to the curve. The amount you get is quoted with LaunchLab's
// own pool math before you sign, and the transaction refuses to fill below that quote minus slippage.

const PRIORITY_MICROLAMPORTS = Number(process.env.PRIORITY_MICROLAMPORTS || 30_000);
const SLIPPAGE_BPS = 100; // 1%: the curve is near-flat, so this only covers other trades landing first

async function platformFees(platformId: PublicKey) {
  const acc = await connection().getAccountInfo(platformId);
  if (!acc) throw new HttpError(500, "Platform not found.");
  const p = PlatformConfig.decode(acc.data);
  return { platformFeeRate: p.feeRate, creatorFeeRate: p.creatorFeeRate };
}

async function walletBalance(owner: PublicKey, mint: PublicKey) {
  const ata = getAssociatedTokenAddressSync(mint, owner);
  try {
    const b = await connection().getTokenAccountBalance(ata);
    return new BN(b.value.amount);
  } catch {
    return new BN(0);
  }
}

export async function quote(mintStr: string, side: "buy" | "sell", amount: BN) {
  const mint = new PublicKey(mintStr);
  const poolId = poolIdFor(mintStr);
  const [pool, cfg] = await Promise.all([getPool(poolId), getConfigInfo()]);
  if (!pool) throw new HttpError(404, "This coin is not on LaunchLab.");
  if (pool.status !== 0) throw new HttpError(409, "This coin has bonded. Undo ends at bonding; it now trades in its Raydium pool.");
  const fees = await platformFees(pool.platformId);
  const common = {
    poolInfo: pool,
    protocolFeeRate: cfg.tradeFeeRate,
    platformFeeRate: fees.platformFeeRate,
    creatorFeeRate: fees.creatorFeeRate,
    shareFeeRate: new BN(0),
    curveType: cfg.curveType,
    transferFeeConfigA: undefined,
    transferFeeConfigB: undefined,
    slot: 0,
  };
  if (side === "buy") {
    const q = Curve.buyExactIn({ ...common, amountB: amount });
    const tokens = (q.amountA as any).amount ?? q.amountA;
    return { mint, poolId, pool, cfg, fees, out: tokens as BN };
  }
  const q = Curve.sellExactIn({ ...common, amountA: amount });
  return { mint, poolId, pool, cfg, fees, out: q.amountB };
}

async function buildTx(owner: PublicKey, ixs: TransactionInstruction[]) {
  const conn = connection();
  const instructions = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 300_000 }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: PRIORITY_MICROLAMPORTS }),
    ...ixs.filter((ix) => !ix.programId.equals(ComputeBudgetProgram.programId)),
  ];
  const [luts, { blockhash, lastValidBlockHeight }] = await Promise.all([getMainLookupTableCache(conn), conn.getLatestBlockhash("confirmed")]);
  const tx = new VersionedTransaction(new TransactionMessage({ payerKey: owner, recentBlockhash: blockhash, instructions }).compileToV0Message(Object.values(luts)));
  return { tx, lastValidBlockHeight };
}

export async function buildTrade(b: Record<string, any>) {
  const owner = pk(b.owner, "owner");
  const mintStr = pk(b.mint, "mint").toBase58();
  const side = b.side === "buy" ? "buy" : "sell";
  const raydium = await raydiumFor(owner);
  if (side === "buy") {
    const sol = Number(b.sol);
    if (!(sol > 0 && sol <= 100)) throw new HttpError(400, "Buy between 0 and 100 SOL.");
    const lamports = new BN(Math.floor(sol * 1e9));
    const q = await quote(mintStr, "buy", lamports);
    const minOut = q.out.muln(10_000 - SLIPPAGE_BPS).divn(10_000);
    const res = await raydium.launchpad.buyToken({
      programId: LAUNCHPAD_PROGRAM,
      mintA: q.mint,
      poolInfo: q.pool,
      configInfo: q.cfg,
      platformFeeRate: q.fees.platformFeeRate,
      buyAmount: lamports,
      minMintAAmount: minOut,
      txVersion: TxVersion.V0,
      skipCheckMintA: true,
    });
    const { tx, lastValidBlockHeight } = await buildTx(owner, res.builder.allInstructions);
    return { tx, lastValidBlockHeight, side, inSol: sol, outTokens: Number(q.out.toString()) / 1e6, minOutTokens: Number(minOut.toString()) / 1e6 };
  }
  // Sell: an amount of tokens, or everything the wallet holds (the undo button).
  const mint = new PublicKey(mintStr);
  const held = await walletBalance(owner, mint);
  let raw = b.all ? held : new BN(Math.floor(Number(b.tokens) * 1e6));
  if (raw.gt(held)) raw = held;
  if (raw.lten(0)) throw new HttpError(400, "This wallet holds none of this coin.");
  const q = await quote(mintStr, "sell", raw);
  const minOut = q.out.muln(10_000 - SLIPPAGE_BPS).divn(10_000);
  await raydium.account.fetchWalletTokenAccounts();
  const res = await raydium.launchpad.sellToken({
    programId: LAUNCHPAD_PROGRAM,
    mintA: mint,
    poolInfo: q.pool,
    configInfo: q.cfg,
    platformFeeRate: q.fees.platformFeeRate,
    sellAmount: raw,
    minAmountB: minOut,
    txVersion: TxVersion.V0,
    skipCheckMintA: true,
  });
  const { tx, lastValidBlockHeight } = await buildTx(owner, res.builder.allInstructions);
  return {
    tx,
    lastValidBlockHeight,
    side,
    inTokens: Number(raw.toString()) / 1e6,
    outSol: Number(q.out.toString()) / 1e9,
    minOutSol: Number(minOut.toString()) / 1e9,
  };
}

// GET ?mint=&side=sell&owner=  → what selling everything returns right now (no transaction)
// GET ?mint=&side=buy&sol=     → tokens a buy gets right now
// POST {owner, mint, side, sol | tokens | all} → a transaction to sign, with the quote it was built on
export default handle(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const mint = pk(req.query.mint, "mint").toBase58();
    if (req.query.side === "buy") {
      const sol = Number(req.query.sol || 1);
      const q = await quote(mint, "buy", new BN(Math.floor(sol * 1e9)));
      return { side: "buy", inSol: sol, outTokens: Number(q.out.toString()) / 1e6 };
    }
    const owner = pk(req.query.owner, "owner");
    const held = await walletBalance(owner, new PublicKey(mint));
    if (held.lten(0)) return { side: "sell", inTokens: 0, outSol: 0 };
    const q = await quote(mint, "sell", held);
    return { side: "sell", inTokens: Number(held.toString()) / 1e6, outSol: Number(q.out.toString()) / 1e9 };
  }
  const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  if (!b || typeof b !== "object") throw new HttpError(400, "Missing body");
  const out = await buildTrade(b);
  const { tx, ...rest } = out;
  return { ...rest, tx: txToBase64(tx) };
});
