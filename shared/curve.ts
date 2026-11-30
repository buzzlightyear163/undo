// UNDO launch math. Shared by the site (live numbers) and the API (the real launch).
// Raydium LaunchLab constant-product curve, checked against LaunchLab's own pool math
// (Raydium SDK getInitParam / checkParam / buyExactIn / sellExactIn).
//
// Every UNDO coin starts on the same near-flat curve: the last buyer before bonding pays 1% more than
// the first. So until a coin bonds, a buy can be sold back for about what it cost. The platform writes
// this curve into LaunchLab as an on-chain rule, so the program itself rejects any other curve here.

export const SUPPLY_TOKENS = 1_000_000_000; // 1B, 6 decimals
export const DECIMALS = 6;
export const HOUR = 3600;
export const DAY = 86_400;

// LaunchLab SOL global config (6s1xP3hpbAfFoNtUNF8mfHsjr2Bd97JxFJRWLbL6aHuX)
export const LL = {
  configId: "6s1xP3hpbAfFoNtUNF8mfHsjr2Bd97JxFJRWLbL6aHuX",
  protocolFee: 0.0025,
  minFundRaisingSol: 24,
  // A standard LaunchLab coin: opens at 27.96 SOL, bonds at 410.83 SOL after raising 85 SOL.
  standardOpenMcSol: 27.96,
  standardGradMcSol: 410.83,
};

export const UNDO = {
  run: 1.01, // bond price / open price
  raiseSol: 85, // real SOL raised on the curve before it bonds
  protocolFee: LL.protocolFee, // Raydium LaunchLab
  platformFee: 0.0075, // UNDO treasury
  // How the UNDO share is spent, as a share of each trade.
  split: { burnCoin: 0.004, buyUndo: 0.0035 },
  maxDevBuyShare: 0.05, // the launch form caps the creator's buy at 5% of supply
  get feeRate() {
    return this.protocolFee + this.platformFee;
  },
};

export type Curve = {
  openMcSol: number;
  gradMcSol: number;
  run: number;
  raiseSol: number;
  soldRate: number;
  poolRate: number;
  virtualA: number; // tokens
  virtualB: number; // SOL
  raw: { supply: string; totalSellA: string; totalLockedAmount: string; totalFundRaisingB: string };
};

const RAW = 10n ** BigInt(DECIMALS);
const RAW_SUPPLY = BigInt(SUPPLY_TOKENS) * RAW;

// A constant-product curve from where it opens and how far it runs to bonding.
// With no migration fee LaunchLab's curve gives sold/pool = sqrt(run).
export function curveFrom(openMcSol: number, run: number): Curve {
  const N = SUPPLY_TOKENS;
  const r = Math.sqrt(run);
  const pool = N / (1 + r); // tokens left for the bonded pool
  const sold = N - pool; // tokens sold on the curve
  const grad = openMcSol * run;
  const raise = (grad * pool) / N; // bond price = raise / pool
  const virtualA = (sold * sold) / (sold - pool);
  const virtualB = (raise * pool) / (sold - pool);
  return {
    openMcSol,
    gradMcSol: grad,
    run,
    raiseSol: raise,
    soldRate: sold / N,
    poolRate: pool / N,
    virtualA,
    virtualB,
    raw: {
      supply: RAW_SUPPLY.toString(),
      totalSellA: BigInt(Math.floor(sold * 1e6)).toString(),
      totalLockedAmount: "0",
      totalFundRaisingB: BigInt(Math.round(raise * 1e9)).toString(),
    },
  };
}

// A constant-product curve from how much it raises and how far it runs.
export function curveFromRaise(raiseSol: number, run: number): Curve {
  const r = Math.sqrt(run);
  const pool = SUPPLY_TOKENS / (1 + r);
  return curveFrom((raiseSol * SUPPLY_TOKENS) / (pool * run), run);
}

export const UNDO_CURVE = curveFromRaise(UNDO.raiseSol, UNDO.run);
export const STANDARD_CURVE = curveFrom(LL.standardOpenMcSol, LL.standardGradMcSol / LL.standardOpenMcSol);

// Rule bands written on chain (ppm of supply sold on the curve, lamports raised). Loose enough for
// rounding, tight enough that a launch here always runs between 1.0088x and 1.0113x and raises 84.5–85.5 SOL.
export const RULE = {
  sellRateMinPpm: 501_100,
  sellRateMaxPpm: 501_400,
  raiseMinLamports: 84_500_000_000,
  raiseMaxLamports: 85_500_000_000,
};

// Is a pool's curve inside the UNDO rule?
export function isUndoCurve(supplyRaw: number, sellRaw: number, raiseLamports: number, lockedRaw: number) {
  if (supplyRaw !== 1e15 || lockedRaw !== 0) return false;
  const ppm = (sellRaw / supplyRaw) * 1e6;
  return ppm >= RULE.sellRateMinPpm && ppm <= RULE.sellRateMaxPpm && raiseLamports >= RULE.raiseMinLamports && raiseLamports <= RULE.raiseMaxLamports;
}

// Fees are taken on the SOL going in (buy) and on the SOL coming out (sell).
// tokens for `solIn` with `filled` (0..1) of the curve already sold.
export function tokensFor(c: Curve, solIn: number, filled = 0, feeRate = UNDO.feeRate) {
  if (!(solIn > 0)) return 0;
  const k = c.virtualA * c.virtualB;
  const soldCap = c.soldRate * SUPPLY_TOKENS;
  const sold = Math.min(Math.max(filled, 0), 1) * soldCap;
  const A = c.virtualA - sold;
  return Math.min(A - k / (k / A + solIn * (1 - feeRate)), soldCap - sold);
}

// SOL it costs to buy a fraction of supply from a fresh curve, fee included.
export function costToBuy(c: Curve, fraction: number, feeRate = UNDO.feeRate) {
  const a = fraction * SUPPLY_TOKENS;
  if (a > c.soldRate * SUPPLY_TOKENS) return Infinity;
  const k = c.virtualA * c.virtualB;
  return (k / (c.virtualA - a) - c.virtualB) / (1 - feeRate);
}

// What undoing a buy costs.
//  now:   buy `solIn` with `filled` of the curve already sold, then sell straight back.
//  worst: same buy, but every other holder sells before you do.
export function undoQuote(c: Curve, filled: number, solIn: number, feeRate = UNDO.feeRate) {
  const k = c.virtualA * c.virtualB;
  const soldCap = c.soldRate * SUPPLY_TOKENS;
  const sold = Math.min(Math.max(filled, 0), 1) * soldCap;
  const A = c.virtualA - sold;
  const B = k / A;
  const tokens = Math.min(A - k / (B + solIn * (1 - feeRate)), soldCap - sold);
  // An immediate round trip on a constant-product curve gives back what went in, minus both fees.
  const backNow = (k / (A - tokens) - B) * (1 - feeRate);
  // If everyone else has left, the curve is back where only your tokens are sold.
  const backWorst = (k / (c.virtualA - tokens) - c.virtualB) * (1 - feeRate);
  return { tokens, backNow, lossNow: 1 - backNow / solIn, backWorst, lossWorst: 1 - backWorst / solIn };
}

// SOL a holder gets for `tokens` on a live pool (virtual + real reserves, in tokens and SOL), fee taken.
export function sellQuote(pool: { vA: number; vB: number; rA: number; rB: number }, tokens: number, feeRate = UNDO.feeRate) {
  const A = pool.vA - pool.rA;
  const B = pool.vB + pool.rB;
  const out = B - (A * B) / (A + tokens);
  return out * (1 - feeRate);
}

// The most a small buy can lose before bonding: bought at the very top, everyone else sold first.
export function undoCeiling(c: Curve = UNDO_CURVE, feeRate = UNDO.feeRate) {
  return 1 - (1 - feeRate) ** 2 / c.run;
}

// The first coin launched on UNDO's own platform, kept on the site as proof that the curve works.
// Set after the first launch. It is not the $UNDO token, which is set with TOKEN_CA.
export const PROOF_LAUNCH = "2U1yrKZxevx7ra3whDrpP6fWUJUtfYkfdhPdRrqe8MK9"; // Level ($LEVEL), first launch on UNDO
