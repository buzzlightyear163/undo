import { Link } from "react-router-dom";
import { usePoll } from "../lib/hooks";
import { ago, short, tokens } from "../lib/format";
import { SAMPLE_TREASURY } from "../lib/sample";
import type { Treasury } from "../lib/api";
import { UNDO } from "../../shared/curve";
import { Empty, PageHead, SolscanAcc, SolscanTx, pct } from "../components/U";

export default function Burns() {
  const live = usePoll<Treasury>("/api/treasury", 30_000);
  const data = live.data ?? (import.meta.env.VITE_SAMPLE === "1" ? SAMPLE_TREASURY : null);
  const error = data ? null : live.error;
  return (
    <main className="u-page">
      <div className="u-wrap">
        <PageHead
          kicker="Burns"
          title="Every burn, from the chain"
          lead={`${pct(UNDO.split.burnCoin, 2)} of every trade buys back the coin that was traded and burns it. ${pct(UNDO.split.buyUndo, 2)} buys back $UNDO. Each burn below is a transaction signed by the treasury.`}
        />
        {data?.treasury && (
          <p className="u-fine">
            Treasury: <SolscanAcc addr={data.treasury}>{short(data.treasury, 6)}</SolscanAcc>
          </p>
        )}

        <section className="u-panel">
          <header className="u-panel-h">
            <h2>Burned so far</h2>
            <span className="dim u-small">share of each coin's 1B supply</span>
          </header>
          {error && !data && <Empty>Could not read the chain right now.</Empty>}
          {!data && !error && <Empty>Reading the chain…</Empty>}
          {data && data.totals.length === 0 && <Empty>No burns yet. The first buyback and burn shows up here as soon as it lands.</Empty>}
          <div className="u-burn-totals">
            {data?.totals.map((t) => (
              <Link to={`/c/${t.mint}`} className="u-burn-t" key={t.mint}>
                <span className="u-coin-t">
                  <b>{t.isUndoToken ? "$UNDO" : t.name || short(t.mint, 4)}</b>
                  <span>{t.symbol ? `$${t.symbol}` : short(t.mint, 4)}</span>
                </span>
                <span className="u-num">{tokens(t.amount)}</span>
                <span className="u-num u-neg">{pct(t.share, 3)}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="u-panel">
          <header className="u-panel-h">
            <h2>Burn log</h2>
          </header>
          {data && data.burns.length === 0 && <Empty>Nothing burned yet.</Empty>}
          <div className="u-trades">
            {data?.burns.map((b) => (
              <div className="u-trade" key={b.sig + b.mint}>
                <span className="u-side u-side-burn">Burn</span>
                <Link to={`/c/${b.mint}`} className="u-link">
                  {b.isUndoToken ? "$UNDO" : b.symbol ? `$${b.symbol}` : short(b.mint, 4)}
                </Link>
                <span className="u-num">{tokens(b.amount)}</span>
                <span className="u-num dim hide-s">{pct(b.amount / 1e9, 4)} of supply</span>
                <span className="u-num dim">
                  <SolscanTx sig={b.sig}>{b.at ? ago(b.at * 1000) : "–"}</SolscanTx>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
