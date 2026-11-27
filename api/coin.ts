import { waitUntil } from "@vercel/functions";
import { HttpError, handle, pk, tokenCa } from "./_lib/solana";
import { loadCoins } from "./_lib/coins";
import { type Activity, readActivity, refreshActivity } from "./_lib/activity";

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

// One coin: live pool state (for the undo quote), its trades on the curve, and, with ?owner=,
// what that wallet put in and took out, so the page can say exactly what an undo costs it right now.
export default handle(async (req, res) => {
  const mint = pk(req.query.mint, "mint").toBase58();
  const owner = req.query.owner ? pk(req.query.owner, "owner").toBase58() : null;
  const [coin] = await loadCoins([mint], { withActivity: true });
  if (!coin) throw new HttpError(404, "This coin is not on LaunchLab.");
  const isOurs = coin.isUndo || (!!tokenCa() && mint === tokenCa());
  let activity: Activity | null = null;
  if (isOurs) {
    const stale = !coin.undo || Date.now() - coin.undo.at > 20_000;
    if (stale) {
      const p = refreshActivity(mint, coin.poolId, { maxTx: 60 }).catch(() => null);
      waitUntil(p);
      activity = (await withTimeout(p, 7000)) ?? (await readActivity(mint));
    } else activity = await readActivity(mint);
  }
  const mine = owner && activity ? activity.perWallet[owner] ?? null : null;
  res.setHeader("Cache-Control", owner ? "no-store" : "s-maxage=6, stale-while-revalidate=20");
  return {
    coin,
    trades: activity?.trades ?? [],
    stats: activity
      ? { buys: activity.buys, sells: activity.sells, boughtSol: activity.boughtSol, soldSol: activity.soldSol, wallets: activity.wallets, undoers: activity.undoers, at: activity.at }
      : null,
    mine,
    now: Math.floor(Date.now() / 1000),
  };
});
