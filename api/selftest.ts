import { Keypair, PublicKey } from "@solana/web3.js";
import BN from "bn.js";
import { Curve, LaunchConstantProductCurve, checkLaunchAgainstCurveRule } from "@raydium-io/raydium-sdk-v2";
import { RULE, STANDARD_CURVE, UNDO, UNDO_CURVE, isUndoCurve, undoCeiling, undoQuote } from "../shared/curve";
import { PUBLIC_RPC, activePlatform, connection, getConfigInfo, getPool, handle, launchApi } from "./_lib/solana";
import { buildLaunch, MAX_DEV_BUY_SOL } from "./build-launch";
import { RULE_CONSTRAINTS, buildSetupTx } from "./setup";
import { buildTrade } from "./trade";
import { poolIdFor } from "./_lib/coins";
import { parseTrade } from "./_lib/activity";

const pct = (v: number, d = 2) => `${(v * 100).toFixed(d)}%`;

// What the UNDO curve does, checked against LaunchLab's live config and simulated against mainnet
// without sending anything.
//   /api/selftest                         curve numbers + full launch simulations
//   /api/selftest?setup=<wallet>          simulates the one-click platform setup for that wallet
//   /api/selftest?mint=<coin>&owner=<w>   simulates a buy, and an undo if that wallet holds the coin
export default handle(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const conn = connection();
  const sim = async (tx: any) => {
    const s = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true, commitment: "processed" });
    return { err: s.value.err, units: s.value.unitsConsumed, logs: (s.value.logs || []).filter((l) => /Instruction:|error|Error|failed|insufficient/i.test(l)).slice(-10) };
  };

  if (req.query.setup) {
    const out = await buildSetupTx(new PublicKey(String(req.query.setup)), "all", {}, { skipBalance: true });
    return { status: out.status, bytes: out.bytes, ...(await sim(out.tx)) };
  }

  if (req.query.mint) {
    let mint = String(req.query.mint);
    // mint=auto: the LaunchLab coin on a curve with the most recent trade, so there are real holders to undo for.
    if (mint === "auto") {
      const d = await launchApi<{ rows: any[] }>(`/get/list?sort=lastTrade&size=30&mintType=default&includeNsfw=true`);
      let pick: string | null = null;
      for (const r of (d.rows || []).slice(0, 30)) {
        const pool = await getPool(poolIdFor(r.mint)).catch(() => null);
        if (pool && pool.status === 0) {
          pick = r.mint;
          break;
        }
      }
      if (!pick) return { error: "no SOL-quoted LaunchLab coin on its curve in the latest trades" };
      mint = pick;
    }
    let owner = String(req.query.owner || "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9");
    // With no owner given, undo is simulated for the biggest holder that is a normal wallet (not the pool).
    let holder: string | null = null;
    if (!req.query.owner) {
      try {
        const largest = await conn.getTokenLargestAccounts(new PublicKey(mint));
        const infos = await conn.getMultipleParsedAccounts(largest.value.slice(0, 8).map((a) => a.address));
        for (const acc of infos.value) {
          const o = (acc?.data as any)?.parsed?.info?.owner;
          if (!o) continue;
          const ownerAcc = await conn.getAccountInfo(new PublicKey(o));
          if (ownerAcc && ownerAcc.owner.toBase58() === "11111111111111111111111111111111") {
            holder = o;
            break;
          }
        }
      } catch {}
      // Fallback: a recent buyer on the curve who still holds the coin.
      if (!holder) {
        try {
          const sigs = await conn.getSignaturesForAddress(poolIdFor(mint), { limit: 25 });
          for (const sg of sigs) {
            if (sg.err) continue;
            const tx = await conn.getParsedTransaction(sg.signature, { maxSupportedTransactionVersion: 0 });
            const t = parseTrade(tx, mint, sg.signature);
            if (!t || t.side !== "buy") continue;
            const bal = await conn.getParsedTokenAccountsByOwner(new PublicKey(t.wallet), { mint: new PublicKey(mint) });
            if (bal.value.some((a) => Number((a.account.data as any).parsed?.info?.tokenAmount?.amount || 0) > 0)) {
              holder = t.wallet;
              break;
            }
          }
        } catch {}
      }
    }
    const out: any = { rpc: PUBLIC_RPC ? "public" : "own", mint, buyer: owner, undoWallet: holder ?? owner };
    try {
      const b = await buildTrade({ owner, mint, side: "buy", sol: 0.5 });
      out.buy = { quoteTokens: b.outTokens, ...(await sim(b.tx)) };
    } catch (e: any) {
      out.buy = { buildError: String(e?.message || e) };
    }
    try {
      const s = await buildTrade({ owner: holder ?? owner, mint, side: "sell", all: true });
      out.undo = { tokens: s.inTokens, quoteSol: s.outSol, ...(await sim(s.tx)) };
    } catch (e: any) {
      out.undo = { buildError: String(e?.message || e) };
    }
    return out;
  }

  // 1. The curve, in plain numbers.
  const c = UNDO_CURVE;
  const first = undoQuote(c, 0, 1);
  const at90 = undoQuote(c, 0.9, 1);
  const std90 = undoQuote(STANDARD_CURVE, 0.9, 1);
  const numbers = {
    feePerTrade: pct(UNDO.feeRate),
    raiseSol: c.raiseSol,
    openMcSol: +c.openMcSol.toFixed(2),
    bondMcSol: +c.gradMcSol.toFixed(2),
    lastBuyerPaysMoreThanFirst: pct(c.run - 1),
    buyAndSellStraightBack: `-${pct(first.lossNow)}`,
    worstCase_boughtAt90_everyoneElseSoldFirst: `-${pct(at90.lossWorst)}`,
    ceilingBeforeBonding: `-${pct(undoCeiling())}`,
    sameWorstCaseOnStandardCurve: `-${pct(std90.lossWorst)}`,
    maxDevBuySol: MAX_DEV_BUY_SOL,
  };

  // 2. LaunchLab's own checks against the live config.
  const [platform, cfg] = await Promise.all([activePlatform(), getConfigInfo()]);
  const raw = c.raw;
  const params = {
    supply: new BN(raw.supply),
    totalSell: new BN(raw.totalSellA),
    totalLockedAmount: new BN(0),
    totalFundRaising: new BN(raw.totalFundRaisingB),
    migrateFee: cfg.migrateFee,
  };
  const curveProblems: string[] = [];
  try {
    Curve.checkParam({ ...params, decimals: 6, config: cfg, migrateType: "cpmm" });
  } catch (e: any) {
    curveProblems.push(`LaunchLab checkParam: ${e?.message || e}`);
  }
  try {
    const init = LaunchConstantProductCurve.getInitParam(params);
    const U64 = new BN(2).pow(new BN(64));
    if (init.a.gte(U64) || init.b.gte(U64)) curveProblems.push("Virtual reserves overflow u64");
  } catch (e: any) {
    curveProblems.push(`getInitParam: ${e?.message || e}`);
  }
  if (!cfg.migrateFee.isZero()) curveProblems.push(`LaunchLab now charges a migrate fee (${cfg.migrateFee.toString()}); recheck the run`);
  if (!isUndoCurve(1e15, Number(raw.totalSellA), Number(raw.totalFundRaisingB), 0)) curveProblems.push("Curve is outside the UNDO rule bands");
  const ruleCheck = checkLaunchAgainstCurveRule({
    rule: { groups: [{ groupId: 0, constraints: RULE_CONSTRAINTS }] } as any,
    context: {
      curveType: 0,
      migrateType: 1,
      migrateCpmmFeeOn: 0,
      supply: params.supply,
      totalSellA: params.totalSell,
      totalFundRaisingB: params.totalFundRaising,
      totalLockedAmount: new BN(0),
      cliffPeriod: new BN(0),
      unlockPeriod: new BN(0),
      baseTokenProgram: 0,
      transferFeeEnabled: 0,
      transferFeeBasisPoints: 0,
      transferFeeMaximumFee: new BN(0),
      unixTimestamp: new BN(Math.floor(Date.now() / 1000)),
    } as any,
  });

  // 3. Full launches simulated on mainnet.
  const owner = String(req.query.owner || "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9");
  const cases = [
    { label: "UNDO curve, no dev buy", devBuySol: 0 },
    { label: "UNDO curve, 1 SOL dev buy", devBuySol: 1 },
    { label: `UNDO curve, max dev buy (${MAX_DEV_BUY_SOL} SOL)`, devBuySol: MAX_DEV_BUY_SOL },
  ];
  const results = [];
  for (const k of cases) {
    try {
      const out = await buildLaunch({ owner, name: "Undo Test", symbol: "UTEST", uri: "https://example.com/meta.json", ...k }, { mint: Keypair.generate() });
      results.push({ label: k.label, bytes: out.tx.serialize().length, ...(await sim(out.tx)) });
    } catch (e: any) {
      results.push({ label: k.label, err: "build", buildError: String(e?.message || e) });
    }
  }

  return {
    numbers,
    curveProblems,
    ruleCheck,
    rule: RULE,
    platform,
    config: {
      minSellRateA: Number(cfg.minSellRateA.toString()) / 1e6,
      minMigrateRateA: Number(cfg.minMigrateRateA.toString()) / 1e6,
      minFundRaisingSol: Number(cfg.minFundRaisingB.toString()) / 1e9,
      migrateFeeSol: Number(cfg.migrateFee.toString()) / 1e9,
      tradeFeeRate: Number(cfg.tradeFeeRate.toString()) / 1e6,
    },
    results,
  };
});
