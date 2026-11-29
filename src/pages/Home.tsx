import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { ago, sol } from "../lib/format";
import { STANDARD_CURVE, UNDO, UNDO_CURVE, undoCeiling, undoQuote } from "../../shared/curve";
import type { Board, Coin } from "../lib/api";
import { CoinCard, CoinMc, Empty, pct, worstUndo } from "../components/U";
import { Tabs, sortFor, useBoard, type TabId } from "./Explore";

const HeroScene = lazy(() => import("../visuals/HeroScene"));

export default function Home() {
  const { board } = useBoard();
  const now = undoQuote(UNDO_CURVE, 0.5, 1);
  const at90 = undoQuote(UNDO_CURVE, 0.9, 1);
  const std90 = undoQuote(STANDARD_CURVE, 0.9, 1);
  return (
    <main className="u-home">
      <section className="u-hero">
        <div className="u-hero-media" aria-hidden="true">
          <img src="/hero.jpg" alt="" />
          <Suspense fallback={null}>
            <HeroScene className="u-hero-canvas" />
          </Suspense>
        </div>
        <div className="u-hero-shade" aria-hidden="true" />
        <div className="u-hero-in">
          <div className="u-hero-copy">
            <p className="u-eyebrow">
              <i /> Live on Raydium LaunchLab
            </p>
            <h1 className="u-display">
              Undo any buy
              <br />
              until bonding.
            </h1>
            <p className="u-lead">
              Every coin here starts on a near-flat curve, so you can sell back for about what you paid until it bonds. A launch that never bonds costs
              you about the fees, not {pct(std90.lossWorst, 0)}.
            </p>
            <div className="u-cta">
              <Link to="/live" className="u-btn u-btn-solid">
                Explore coins
              </Link>
              <Link to="/launch" className="u-btn u-btn-ghost">
                Launch a coin
              </Link>
            </div>
          </div>

          <aside className="u-undo-card" aria-label="What an undo costs">
            <p className="u-uc-k">Undo a 1 SOL buy, right now</p>
            <p className="u-uc-big">
              <span className="u-neg">−{pct(now.lossNow, 2)}</span>
              <span className="u-uc-sub">back {now.backNow.toFixed(3)} SOL</span>
            </p>
            <div className="u-uc-rows">
              <div>
                <span className="u-uc-v">−{pct(at90.lossWorst)}</span>
                <span className="u-uc-l">bought at 90%, everyone else sold first</span>
              </div>
              <div>
                <span className="u-uc-v dim">−{pct(std90.lossWorst, 0)}</span>
                <span className="u-uc-l">the same buy on a standard curve</span>
              </div>
            </div>
            <p className="u-uc-fine">Fees are always charged. Undo ends when the coin bonds.</p>
          </aside>
        </div>
      </section>

      <Closest coins={board?.coins ?? null} />

      <section className="u-cards u-wrap" aria-label="Why it matters">
        <article className="u-card">
          <span className="u-card-n">01</span>
          <h3>Your loss has a ceiling.</h3>
          <p>
            Before bonding, the most a buy can lose is about {pct(undoCeiling(), 0)}: the fee in, the fee out and a {pct(UNDO.run - 1, 0)} curve. Not the
            whole bag.
          </p>
        </article>
        <article className="u-card">
          <span className="u-card-n">02</span>
          <h3>No rush to be early.</h3>
          <p>Buying at 90% costs under {pct(UNDO.run - 1, 0)} more than buying at 1%. Wait until a coin looks like it will bond, then get in.</p>
        </article>
        <article className="u-card">
          <span className="u-card-n">03</span>
          <h3>Nothing to snipe.</h3>
          <p>The price is the same for everyone from the first block to the last, so being first buys you nothing.</p>
        </article>
      </section>

      <HomeExplore board={board} />

      <Stats board={board} />

      <section className="u-end u-wrap">
        <h2>Launch a coin people can undo.</h2>
        <p>Name, ticker, image. The curve is already set and it is the same for everyone, you included.</p>
        <div className="u-cta">
          <Link to="/launch" className="u-btn u-btn-solid">
            Launch a coin
          </Link>
          <Link to="/docs" className="u-btn u-btn-ghost">
            How undo works
          </Link>
        </div>
      </section>
    </main>
  );
}

function HomeExplore({ board }: { board: Board | null }) {
  const [tab, setTab] = useState<TabId>("trending");
  const list = sortFor(tab, board?.coins ?? []).slice(0, 6);
  return (
    <section className="u-wrap u-home-explore">
      <header className="u-sec-h">
        <h2>Explore</h2>
        <Link to={tab === "trending" ? "/live" : `/live?tab=${tab}`} className="u-more">
          View all <span aria-hidden="true">→</span>
        </Link>
      </header>
      <Tabs tab={tab} onTab={setTab} />
      {board && list.length === 0 && <Empty>Nothing here yet.</Empty>}
      <div className="u-grid">
        {list.map((c) => (
          <CoinCard c={c} key={c.mint} />
        ))}
      </div>
    </section>
  );
}

function Stats({ board }: { board: Board | null }) {
  const s = board?.stats;
  const std = undoQuote(STANDARD_CURVE, 0.9, 1).lossWorst;
  const modeled = s ? s.undoneSol * (std - undoCeiling()) : null;
  return (
    <section className="u-wrap u-stats" aria-label="Totals">
      <div>
        <span>Launched</span>
        <b>{s?.launched ?? "–"}</b>
      </div>
      <div>
        <span>Bonded</span>
        <b>{s?.bonded ?? "–"}</b>
      </div>
      <div>
        <span>Undos</span>
        <b>{s?.undos ?? "–"}</b>
      </div>
      <div>
        <span>SOL undone</span>
        <b>{s ? sol(s.undoneSol, 1) : "–"}</b>
      </div>
      <div className="u-stat-est">
        <span>
          Losses capped <em className="u-est">Estimate</em>
        </span>
        <b>{modeled != null ? sol(modeled, 1) : "–"}</b>
        <small>Modeled, not read from the chain: what the same undos could have lost on a standard curve.</small>
      </div>
    </section>
  );
}

function Closest({ coins }: { coins: Coin[] | null }) {
  const list = (coins ?? []).filter((c) => c.status === "curve").sort((a, b) => b.fill - a.fill).slice(0, 5);
  return (
    <section className="u-closest u-wrap" id="closest">
      <header className="u-sec-h">
        <h2>Closest to bonding</h2>
        <Link to="/live?tab=bonding" className="u-more">
          View all <span aria-hidden="true">→</span>
        </Link>
      </header>
      <div className="u-rows" role="table">
        <div className="u-row u-row-h" role="row">
          <span>#</span>
          <span>Coin</span>
          <span>To bonding</span>
          <span className="r">Market cap</span>
          <span className="r">Worst-case undo</span>
          <span className="r hide-s">Age</span>
        </div>
        {coins == null && <div className="u-empty">Reading the chain…</div>}
        {coins != null && list.length === 0 && <div className="u-empty">No coins on the curve right now. Launch the first one.</div>}
        {list.map((c, i) => {
          return (
            <Link to={`/c/${c.mint}`} className="u-row" role="row" key={c.mint}>
              <span className="u-rank">{i + 1}</span>
              <span className="u-coin">
                {c.image ? <img src={c.image} alt="" className="u-ava" /> : <span className="u-ava u-ava-t">{c.symbol.slice(0, 2)}</span>}
                <span className="u-coin-t">
                  <b>{c.name}</b>
                  <span>${c.symbol}</span>
                </span>
              </span>
              <span className="u-bond">
                <span className="u-bar">
                  <i style={{ width: `${Math.min(100, c.fill * 100)}%` }} />
                </span>
                <span className="u-bond-p">{pct(c.fill, 0)}</span>
              </span>
              <span className="r u-num">
                <CoinMc c={c} />
              </span>
              <span className="r u-num u-neg">−{pct(worstUndo(c), 2)}</span>
              <span className="r u-num dim hide-s">{ago(c.createdAt)}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
