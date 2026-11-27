import { PublicKey } from "@solana/web3.js";
import { UNDO } from "../shared/curve";
import { activePlatform, connection, handle, ownPlatformId, ruleIdFor, solUsd, tokenCa, treasuryWallet } from "./_lib/solana";

// Only show the CA once the mint exists on chain, so the site never points buyers at an address that isn't live.
async function liveCa(): Promise<string | null> {
  const ca = tokenCa();
  if (!ca) return null;
  try {
    const acc = await connection().getAccountInfo(new PublicKey(ca));
    return acc ? ca : null;
  } catch {
    return null;
  }
}

let cache: { at: number; v: any } | null = null;

export default handle(async (_req, res) => {
  res.setHeader("Cache-Control", "s-maxage=20, stale-while-revalidate=60");
  if (cache && Date.now() - cache.at < 20_000) return cache.v;
  const own = ownPlatformId();
  const [platform, sol, ca, ruleAcc] = await Promise.all([
    activePlatform().catch(() => null),
    solUsd().catch(() => ({ usd: 0, change24h: null })),
    liveCa(),
    own ? connection().getAccountInfo(ruleIdFor(own)).catch(() => null) : Promise.resolve(null),
  ]);
  const v = {
    ticker: "UNDO",
    ca,
    x: process.env.X_URL || null,
    platform,
    ownPlatformExpected: own?.toBase58() ?? null,
    platformAdmin: (process.env.PLATFORM_ADMIN || "").trim() || null,
    ruleLive: !!(platform?.own && platform.restrictCurveParam && ruleAcc),
    treasury: treasuryWallet(),
    protocolFee: UNDO.protocolFee,
    platformFee: platform?.own ? platform.feeRate : UNDO.platformFee,
    solUsd: sol.usd,
  };
  cache = { at: Date.now(), v };
  return v;
});
