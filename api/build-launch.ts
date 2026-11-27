import { ComputeBudgetProgram, Keypair, PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import BN from "bn.js";
import { LAUNCHPAD_PROGRAM, TxVersion, getMainLookupTableCache, getPdaLaunchpadPoolId } from "@raydium-io/raydium-sdk-v2";
import { NATIVE_MINT } from "@solana/spl-token";
import { UNDO, UNDO_CURVE, costToBuy } from "../shared/curve";
import { HttpError, SOL_CONFIG, activePlatform, body, connection, getConfigInfo, handle, pk, raydiumFor, txToBase64 } from "./_lib/solana";

const PRIORITY_MICROLAMPORTS = Number(process.env.PRIORITY_MICROLAMPORTS || 30_000);
const CU_LIMIT = 500_000;
// The creator buys at the same price as everyone else, capped at 5% of supply.
export const MAX_DEV_BUY_SOL = Math.floor(costToBuy(UNDO_CURVE, UNDO.maxDevBuyShare) * 10) / 10;

export function validateLaunch(b: Record<string, any>) {
  const name = String(b.name ?? "").trim();
  const symbol = String(b.symbol ?? "").trim().replace(/^\$/, "").toUpperCase();
  const uri = String(b.uri ?? "").trim();
  if (!name || name.length > 32) throw new HttpError(400, "Name has to be 1 to 32 characters.");
  if (!/^[A-Z0-9]{1,10}$/.test(symbol)) throw new HttpError(400, "Ticker has to be 1 to 10 letters or digits.");
  if (!/^https:\/\//.test(uri) || uri.length > 200) throw new HttpError(400, "Upload the coin image first.");
  const devBuySol = Math.max(0, Number(b.devBuySol || 0));
  if (!(devBuySol <= MAX_DEV_BUY_SOL)) throw new HttpError(400, `The dev buy can be at most ${MAX_DEV_BUY_SOL} SOL (5% of supply).`);
  return { name, symbol, uri, devBuySol };
}

export async function buildLaunch(b: Record<string, any>, opts: { mint?: Keypair } = {}) {
  const owner = pk(b.owner, "owner");
  const v = validateLaunch(b);
  const conn = connection();
  const [platform, configInfo, raydium] = await Promise.all([activePlatform(), getConfigInfo(), raydiumFor(owner)]);
  if (process.env.PLATFORM_ADMIN && !platform.own) throw new HttpError(503, "UNDO's platform is not live yet. Try again shortly.");

  const mint = opts.mint ?? Keypair.generate();
  const { publicKey: poolId } = getPdaLaunchpadPoolId(LAUNCHPAD_PROGRAM, mint.publicKey, NATIVE_MINT);
  const c = UNDO_CURVE.raw;

  const res = await raydium.launchpad.createLaunchpad({
    programId: LAUNCHPAD_PROGRAM,
    mintA: mint.publicKey,
    name: v.name,
    symbol: v.symbol,
    uri: v.uri,
    decimals: 6,
    migrateType: "cpmm",
    configId: SOL_CONFIG,
    configInfo,
    platformId: new PublicKey(platform.id),
    txVersion: TxVersion.V0,
    slippage: new BN(300), // 3% on the dev buy
    buyAmount: new BN(Math.floor(v.devBuySol * 1e9)),
    createOnly: v.devBuySol <= 0,
    extraSigners: [mint],
    supply: new BN(c.supply),
    totalSellA: new BN(c.totalSellA),
    totalFundRaisingB: new BN(c.totalFundRaisingB),
    totalLockedAmount: new BN(0),
    cliffPeriod: new BN(0),
    unlockPeriod: new BN(0),
  });

  const sdkIx: TransactionInstruction[] = res.builder.allInstructions.filter((ix) => !ix.programId.equals(ComputeBudgetProgram.programId));
  const instructions = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU_LIMIT }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: PRIORITY_MICROLAMPORTS }),
    ...sdkIx,
  ];
  const [luts, { blockhash, lastValidBlockHeight }] = await Promise.all([getMainLookupTableCache(conn), conn.getLatestBlockhash("confirmed")]);
  const msg = new TransactionMessage({ payerKey: owner, recentBlockhash: blockhash, instructions }).compileToV0Message(Object.values(luts));
  const tx = new VersionedTransaction(msg);
  tx.sign([mint]);
  const size = tx.serialize().length;
  if (size > 1232) throw new Error(`Launch transaction is too large (${size} bytes). Set the dev buy to 0 and try again.`);

  return { tx, mint: mint.publicKey.toBase58(), poolId: poolId.toBase58(), platformId: platform.id, lastValidBlockHeight };
}

export default handle(async (req) => {
  const b = body(req);
  const out = await buildLaunch(b);
  return { tx: txToBase64(out.tx), mint: out.mint, poolId: out.poolId, platformId: out.platformId, lastValidBlockHeight: out.lastValidBlockHeight };
});
