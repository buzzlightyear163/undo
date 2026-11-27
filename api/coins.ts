import { waitUntil } from "@vercel/functions";
import { HttpError, handle, launchApi, ownPlatformId, pk } from "./_lib/solana";
import { cached, listJson, putFile } from "./_lib/store";
import { type CoinRow, loadCoins } from "./_lib/coins";
import { refreshActivity } from "./_lib/activity";

// Every coin launched on UNDO's own platform with the UNDO curve.
// The $UNDO token itself trades on Raydium LaunchLab and is not listed here.

export async function undoCoins(): Promise<CoinRow[]> {
  return cached("coins", 15_000, async () => {
    const registry = await listJson<{ mint: string }>("launches/");
    const mints = registry.map((r) => r.mint);
    const own = ownPlatformId();
    if (own) {
      try {
        for (const sort of ["new", "lastTrade"]) {
          const d = await launchApi<{ rows: any[] }>(`/get/list?sort=${sort}&size=100&mintType=default&includeNsfw=true&platformId=${own.toBase58()}`);
          for (const r of d.rows || []) mints.push(r.mint);
        }
      } catch {}
    }
    const rows = await loadCoins(mints, { withActivity: true });
    const ownId = own?.toBase58();
    return rows.filter((r) => r.isUndo && (!ownId || r.platformId === ownId)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  });
}

// Trades are read in the background so the list never waits on them. A few coins per request.
const STALE_MS = 60_000;
let refreshing = false;
function refreshSome(coins: CoinRow[]) {
  if (refreshing) return;
  const stale = coins
    .filter((c) => c.status === "curve" || !c.undo)
    .filter((c) => !c.undo || Date.now() - c.undo.at > STALE_MS)
    .sort((a, b) => (a.undo?.at ?? 0) - (b.undo?.at ?? 0))
    .slice(0, 4);
  if (!stale.length) return;
  refreshing = true;
  waitUntil(
    (async () => {
      for (const c of stale) await refreshActivity(c.mint, c.poolId, { maxTx: 80 }).catch(() => null);
    })().finally(() => {
      refreshing = false;
    }),
  );
}

export default handle(async (req, res) => {
  if (req.method === "POST") {
    // Adds a launch to the list once it is on chain with the UNDO curve.
    const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const mint = pk(b?.mint, "mint").toBase58();
    let row: CoinRow | undefined;
    for (let i = 0; i < 4 && !row; i++) {
      [row] = await loadCoins([mint]);
      if (!row) await new Promise((r) => setTimeout(r, 1500));
    }
    if (!row) throw new HttpError(404, "The launch is not on chain yet. Try again in a few seconds.");
    if (!row.isUndo) throw new HttpError(400, "This coin was not launched on the UNDO curve.");
    await putFile(`launches/${mint}.json`, JSON.stringify({ mint, at: Date.now() }), "application/json");
    return { ok: true, mint };
  }
  const coins = await undoCoins();
  refreshSome(coins);
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
  const curve = coins.filter((c) => c.status === "curve");
  return {
    at: Date.now(),
    coins,
    stats: {
      launched: coins.length,
      onCurve: curve.length,
      bonded: coins.length - curve.length,
      undos: coins.reduce((s, c) => s + (c.undo?.sells ?? 0), 0),
      undoneSol: coins.reduce((s, c) => s + (c.undo?.undoneSol ?? 0), 0),
      boughtSol: coins.reduce((s, c) => s + (c.undo?.boughtSol ?? 0), 0),
      wallets: coins.reduce((s, c) => s + (c.undo?.wallets ?? 0), 0),
    },
  };
});
