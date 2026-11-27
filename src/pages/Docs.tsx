import { Link } from "react-router-dom";
import { RULE, STANDARD_CURVE, UNDO, UNDO_CURVE, costToBuy, undoCeiling, undoQuote } from "../../shared/curve";
import { Money, PageHead, pct } from "../components/U";

export default function Docs() {
  const c = UNDO_CURVE;
  const first = undoQuote(c, 0, 1);
  const at90 = undoQuote(c, 0.9, 1);
  const std90 = undoQuote(STANDARD_CURVE, 0.9, 1);
  const devMax = costToBuy(c, UNDO.maxDevBuyShare);
  const faq = [
    {
      q: "Is undo a refund?",
      a: `No. Undo is a sell back to the curve. Because the curve is almost flat, the price you sell at is close to the price you bought at. The ${pct(UNDO.feeRate, 0)} fee is charged on the way in and on the way out, every time.`,
    },
    {
      q: "What does it cost to undo a buy?",
      a: `Sell straight back and you lose ${pct(first.lossNow, 2)}: the fee twice. If you bought at 90% and every other holder sold before you, you lose ${pct(at90.lossWorst, 2)}. The most a buy can lose before bonding is about ${pct(undoCeiling(), 1)}.`,
    },
    {
      q: "Then why does the flat curve matter, if selling straight back only costs the fee anywhere?",
      a: `Selling straight back costs only the fee on any curve. What changes is what happens when others sell before you. On a standard LaunchLab curve, a buy at 90% loses ${pct(std90.lossWorst, 0)} if everyone else exits first. Here it loses ${pct(at90.lossWorst, 1)}.`,
    },
    {
      q: "When does undo stop?",
      a: `When the curve has raised ${c.raiseSol} SOL the coin bonds into a Raydium pool. From then on it trades freely, up or down, and there is no undo.`,
    },
    {
      q: "Can the creator dump?",
      a: `The creator buys at the same price as everyone, capped at 5% of supply (about ${devMax.toFixed(1)} SOL), and can undo like anyone else. Before bonding a sell moves the price by at most ${pct(UNDO.run - 1, 0)}. Creators get no free tokens here, so there is nothing to vest.`,
    },
    {
      q: "Why is there nothing to snipe?",
      a: "The first buyer and the last buyer before bonding pay within 1% of each other. Being first buys you nothing.",
    },
  ];

  return (
    <main className="u-page">
      <div className="u-wrap u-docs">
        <PageHead kicker="Docs" title="How undo works" lead="One curve for every coin, written into Raydium LaunchLab as a rule. Here is what it does and what it does not." />

        <section className="u-panel">
          <h2 className="u-side-h">The curve, in numbers</h2>
          <dl className="u-mini-kv u-kv-wide">
            <div>
              <dt>Curve</dt>
              <dd>LaunchLab constant product, near-flat</dd>
            </div>
            <div>
              <dt>Opens at</dt>
              <dd>
                <Money s={c.openMcSol} /> market cap
              </dd>
            </div>
            <div>
              <dt>Bonds at</dt>
              <dd>
                <Money s={c.gradMcSol} /> market cap
              </dd>
            </div>
            <div>
              <dt>Last buyer pays</dt>
              <dd>{pct(c.run - 1, 0)} more than the first</dd>
            </div>
            <div>
              <dt>Raised before bonding</dt>
              <dd>{c.raiseSol} SOL</dd>
            </div>
            <div>
              <dt>Supply sold on the curve</dt>
              <dd>{pct(c.soldRate, 1)}, the rest goes to the pool</dd>
            </div>
            <div>
              <dt>Fee per trade</dt>
              <dd>
                {pct(UNDO.feeRate, 2)} ({pct(UNDO.protocolFee, 2)} Raydium, {pct(UNDO.platformFee, 2)} UNDO)
              </dd>
            </div>
            <div>
              <dt>Buy and sell straight back</dt>
              <dd className="u-neg">−{pct(first.lossNow, 2)}</dd>
            </div>
            <div>
              <dt>Bought at 90%, everyone else sold first</dt>
              <dd className="u-neg">−{pct(at90.lossWorst, 2)}</dd>
            </div>
            <div>
              <dt>Same, on a standard LaunchLab curve</dt>
              <dd>−{pct(std90.lossWorst, 0)}</dd>
            </div>
            <div>
              <dt>After bonding</dt>
              <dd>Raydium CPMM pool, LP 100% burned</dd>
            </div>
          </dl>
          <p className="u-fine">
            The rule on chain only accepts launches that sell {(RULE.sellRateMinPpm / 1e4).toFixed(2)}–{(RULE.sellRateMaxPpm / 1e4).toFixed(2)}% of supply on the curve and raise{" "}
            {RULE.raiseMinLamports / 1e9}–{RULE.raiseMaxLamports / 1e9} SOL, with nothing locked. LaunchLab itself rejects anything else on this platform.
          </p>
        </section>

        <section className="u-panel">
          <h2 className="u-side-h">Honest by default</h2>
          <ul className="u-list">
            <li>Undo works until bonding. After that, a coin trades like any other.</li>
            <li>The fee is always charged, on the buy and on the sell. Undo never gives back everything.</li>
            <li>Every number on a coin page is computed from the live pool, with LaunchLab's own math.</li>
            <li>Buybacks and burns are signed by hand from the treasury and read back from the chain. Nothing runs on a timer.</li>
            <li>
              Anything marked <em className="u-est">Estimate</em> is modeled, not read from the chain.
            </li>
          </ul>
        </section>

        <section className="u-panel">
          <h2 className="u-side-h">Questions</h2>
          <div className="u-faq">
            {faq.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="u-fine">
          Ready? <Link to="/launch">Launch a coin →</Link>
        </p>
      </div>
    </main>
  );
}
