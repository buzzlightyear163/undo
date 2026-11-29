import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { usePoll, useCopy } from "../lib/hooks";
import { useSendTx, useSite } from "../lib/site";
import { postJSON } from "../lib/api";
import { ago, short, sol, tokens } from "../lib/format";
import type { Coin, CoinDetail } from "../lib/api";
import { PROOF_LAUNCH, UNDO, UNDO_CURVE, undoQuote } from "../../shared/curve";
import { sampleDetail } from "../lib/sample";
import { Ava, Bar, CoinMc, Empty, Money, SolscanAcc, SolscanTx, StatusTag, Steps, Tag, pct, worstUndo } from "../components/U";

type Review = { side: "buy" | "sell"; tx: string; outSol?: number; minOutSol?: number; outTokens?: number; minOutTokens?: number; inSol?: number; inTokens?: number };
const STEPS = [
  { id: "build", label: "Quote from the curve" },
  { id: "review", label: "Check the amount" },
  { id: "sign", label: "Approve in your wallet" },
  { id: "confirm", label: "Confirm on chain" },
];

// Tokens a buy gets on the live pool, fee taken on the way in.
function buyTokens(c: Coin, solIn: number) {
  const A = c.pool.vA - c.pool.rA;
  const B = c.pool.vB + c.pool.rB;
  const left = Math.max(0, UNDO_CURVE.soldRate * 1e9 - c.pool.rA);
  return Math.min(A - (A * B) / (B + solIn * (1 - UNDO.feeRate)), left);
}

export default function CoinPage() {
  const { mint = "" } = useParams();
  const { publicKey } = useWallet();
  const owner = publicKey?.toBase58() ?? null;
  const live = usePoll<CoinDetail>(`/api/coin?mint=${mint}${owner ? `&owner=${owner}` : ""}`, 12_000);
  const sample = import.meta.env.VITE_SAMPLE === "1" && !live.data ? sampleDetail(mint) : null;
  const data = live.data ?? sample;
  const error = sample ? null : live.error;
  const { config } = useSite();
  const { copied, copy } = useCopy();
  const c = data?.coin;

  useEffect(() => {
    if (c?.symbol) document.title = `$${c.symbol} · UNDO`;
  }, [c?.symbol]);

  if (error && !data)
    return (
      <main className="u-page">
        <div className="u-wrap">
          <Empty>
            {error.includes("not on LaunchLab") ? "This coin is not on Raydium LaunchLab." : "Could not load this coin right now."} <Link to="/live">Back to Explore →</Link>
          </Empty>
        </div>
      </main>
    );
  if (!c)
    return (
      <main className="u-page">
        <div className="u-wrap">
          <Empty>Reading the chain…</Empty>
        </div>
      </main>
    );

  const isToken = !!config?.ca && c.mint === config.ca;
  const isProof = !!PROOF_LAUNCH && c.mint === PROOF_LAUNCH;
  const open = c.status === "curve";
  const raydium = `https://raydium.io/launchpad/token/?mint=${c.mint}`;
  const dex = `https://dexscreener.com/solana/${c.mint}`;
  const st = data?.stats;

  return (
    <main className="u-page">
      <div className="u-wrap">
        <div className="u-coin-h">
          <Ava c={c} size={72} />
          <div className="u-coin-ht">
            <div className="u-coin-name">
              <h1>{c.name || "Unnamed"}</h1>
              <span className="u-coin-sym">${c.symbol}</span>
            </div>
            <div className="u-coin-tags">
              <StatusTag c={c} />
              {isToken && <Tag>$UNDO token</Tag>}
              {isProof && <Tag>Proof launch</Tag>}
              {!c.isUndo && !isToken && <Tag tone="warn">Not on the UNDO curve</Tag>}
            </div>
            <div className="u-coin-meta">
              <button className="u-ca" onClick={() => copy(c.mint)} title="Copy contract address">
                {short(c.mint, 5)} <span>{copied === c.mint ? "copied" : "copy"}</span>
              </button>
              <span className="dim">launched {ago(c.createdAt)} ago</span>
              {c.website && (
                <a href={c.website} target="_blank" rel="noreferrer" className="u-link">
                  Website
                </a>
              )}
              {c.twitter && (
                <a href={c.twitter} target="_blank" rel="noreferrer" className="u-link">
                  X
                </a>
              )}
              {c.telegram && (
                <a href={c.telegram} target="_blank" rel="noreferrer" className="u-link">
                  Telegram
                </a>
              )}
              <a href={dex} target="_blank" rel="noreferrer" className="u-link">
                DexScreener ↗
              </a>
            </div>
          </div>
          <div className="u-coin-mc">
            <span>Market cap</span>
            <b>
              <CoinMc c={c} />
            </b>
          </div>
        </div>

        {!c.isUndo && !isToken && (
          <div className="u-notice warn">This coin is on LaunchLab but was not launched on the UNDO curve, so undo does not apply to it.</div>
        )}
        {!c.isUndo && isToken && (
          <div className="u-notice">$UNDO itself trades on a standard LaunchLab curve. Undo applies to the coins launched on UNDO.</div>
        )}

        <div className="u-coin-grid">
          <div className="u-coin-main">
            <section className="u-panel">
              <header className="u-panel-h">
                <h2>{open ? "Distance to bonding" : "Bonded"}</h2>
                <span className="u-num dim">
                  {c.raisedSol.toFixed(2)} / {c.raiseSol.toFixed(0)} SOL
                </span>
              </header>
              <div className="u-bondbig">
                <Bar value={open ? c.fill : 1} />
                <b>{pct(open ? c.fill : 1, 1)}</b>
              </div>
              <p className="u-fine">
                {open
                  ? `Undo stays open until the curve raises ${c.raiseSol.toFixed(0)} SOL. Then the coin bonds into a Raydium pool holding the other half of the supply, and trades freely.`
                  : "This coin bonded. Undo ended at bonding, and it now trades freely in its Raydium pool."}
              </p>
            </section>

            <section className="u-panel u-chart">
              <iframe title="Chart" src={`https://dexscreener.com/solana/${c.mint}?embed=1&loadChartSettings=0&trades=0&tabs=0&info=0&chartLeftToolbar=0&chartTheme=dark&theme=dark&chartStyle=1&chartType=usd&interval=5`} loading="lazy" />
            </section>

            <section className="u-panel">
              <header className="u-panel-h">
                <h2>On the curve</h2>
                <span className="dim u-small">read from the chain</span>
              </header>
              <dl className="u-kv4">
                <div>
                  <dt>Buys</dt>
                  <dd>{st?.buys ?? "–"}</dd>
                </div>
                <div>
                  <dt>Undos</dt>
                  <dd>{st?.sells ?? "–"}</dd>
                </div>
                <div>
                  <dt>SOL undone</dt>
                  <dd>{st ? sol(st.soldSol, 2) : "–"}</dd>
                </div>
                <div>
                  <dt>Wallets</dt>
                  <dd>{st?.wallets ?? "–"}</dd>
                </div>
              </dl>
              <Trades d={data!} symbol={c.symbol} />
            </section>
          </div>

          <aside className="u-coin-side">
            {c.isUndo ? (
              open ? (
                <TradeBox c={c} mine={data?.mine ?? null} />
              ) : (
                <section className="u-panel">
                  <h2 className="u-side-h">Undo ended at bonding</h2>
                  <p className="u-fine">After bonding a coin trades like any other: the price moves freely and there is no undo.</p>
                  <a className="u-btn u-btn-solid u-btn-block" href={raydium} target="_blank" rel="noreferrer">
                    Trade on Raydium ↗
                  </a>
                </section>
              )
            ) : (
              <section className="u-panel">
                <a className="u-btn u-btn-solid u-btn-block" href={raydium} target="_blank" rel="noreferrer">
                  Trade on Raydium ↗
                </a>
              </section>
            )}
            {c.description && (
              <section className="u-panel">
                <h2 className="u-side-h">About</h2>
                <p className="u-fine u-pre">{c.description}</p>
              </section>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}

function Trades({ d, symbol }: { d: CoinDetail; symbol: string }) {
  if (!d.trades.length) return <Empty>No trades read yet.</Empty>;
  return (
    <div className="u-trades">
      {d.trades.slice(0, 20).map((t) => (
        <div className="u-trade" key={t.sig}>
          <span className={`u-side u-side-${t.side}`}>{t.side === "buy" ? "Buy" : "Undo"}</span>
          <SolscanAcc addr={t.wallet}>{short(t.wallet, 4)}</SolscanAcc>
          <span className="u-num">{t.sol.toFixed(3)} SOL</span>
          <span className="u-num dim hide-s">
            {tokens(t.tokens)} ${symbol}
          </span>
          <span className="u-num dim">
            <SolscanTx sig={t.sig}>{t.at ? ago(t.at * 1000) : "–"}</SolscanTx>
          </span>
        </div>
      ))}
    </div>
  );
}

function TradeBox({ c, mine }: { c: Coin; mine: CoinDetail["mine"] }) {
  const { publicKey } = useWallet();
  const { openWallet, toast } = useSite();
  const sendTx = useSendTx();
  const owner = publicKey?.toBase58() ?? null;
  const [tab, setTab] = useState<"undo" | "buy">("undo");
  const [amount, setAmount] = useState("0.5");
  const [stage, setStage] = useState<string>("idle");
  const [review, setReview] = useState<Review | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const sell = usePoll<{ inTokens: number; outSol: number }>(owner ? `/api/trade?mint=${c.mint}&side=sell&owner=${owner}` : null, 12_000);

  const now1 = undoQuote(UNDO_CURVE, c.fill, 1);
  const worst = worstUndo(c);
  const held = sell.data?.inTokens ?? 0;
  const back = sell.data?.outSol ?? 0;
  const netIn = mine ? mine.in - mine.out : null; // SOL this wallet put into this curve, minus what it already took out
  const loss = netIn != null && netIn > 0 && held > 0 ? netIn - back : null;

  const solIn = Math.max(0, Number(amount) || 0);
  const buyOut = useMemo(() => buyTokens(c, solIn), [c, solIn]);
  const busy = stage !== "idle" && stage !== "done" && stage !== "review";

  async function start(side: "buy" | "sell") {
    if (!owner) return openWallet();
    setErr(null);
    setStage("build");
    try {
      const r = await postJSON<Review>("/api/trade", side === "buy" ? { owner, mint: c.mint, side, sol: solIn } : { owner, mint: c.mint, side, all: true });
      setReview({ ...r, side });
      setStage("review");
    } catch (e: any) {
      setErr(String(e?.message || e));
      setStage("idle");
    }
  }

  async function confirm() {
    if (!review) return;
    try {
      await sendTx(review.tx, (s) => setStage(s === "send" ? "confirm" : s));
      setStage("done");
      toast(review.side === "sell" ? "Undone. The SOL is back in your wallet." : "Bought. You can undo it until the coin bonds.");
      setReview(null);
      setTimeout(() => setStage("idle"), 1800);
    } catch (e: any) {
      setErr(String(e?.message || e));
      setStage("idle");
      setReview(null);
    }
  }

  return (
    <section className="u-panel u-tradebox">
      <div className="u-seg" role="tablist">
        <button role="tab" aria-selected={tab === "undo"} className={tab === "undo" ? "on" : ""} onClick={() => setTab("undo")}>
          Undo
        </button>
        <button role="tab" aria-selected={tab === "buy"} className={tab === "buy" ? "on" : ""} onClick={() => setTab("buy")}>
          Buy
        </button>
      </div>

      <div className="u-undo-now">
        <span className="u-k">Undo cost right now</span>
        {owner && held > 0 ? (
          <>
            <b className="u-neg">{loss != null ? `−${sol(Math.max(0, loss), 4)}` : `${sol(back, 4)} back`}</b>
            <span className="u-fine">
              Your {tokens(held)} ${c.symbol} sell back for <b>{sol(back, 4)}</b> now.
              {netIn != null && netIn > 0 && (
                <>
                  {" "}
                  You put in {sol(netIn, 4)} on this curve, so an undo now costs you {pct(Math.max(0, loss ?? 0) / netIn, 2)}.
                </>
              )}
            </span>
          </>
        ) : (
          <>
            <b className="u-neg">−{pct(now1.lossNow, 2)}</b>
            <span className="u-fine">
              Buy 1 SOL and sell straight back: {sol(now1.backNow, 3)} returns. If everyone else sold before you, a buy made now would still get back {pct(1 - worst, 1)}.
            </span>
          </>
        )}
      </div>

      {tab === "undo" ? (
        <div className="u-tb-body">
          {!owner ? (
            <button className="u-btn u-btn-solid u-btn-block" onClick={openWallet}>
              Connect to undo
            </button>
          ) : held > 0 ? (
            <button className="u-btn u-btn-accent u-btn-block" disabled={busy} onClick={() => start("sell")}>
              Undo · get {sol(back, 3)}
            </button>
          ) : (
            <p className="u-fine">This wallet holds none of this coin. Buy first, then you can undo it any time before bonding.</p>
          )}
        </div>
      ) : (
        <div className="u-tb-body">
          <label className="u-field">
            <span>Amount</span>
            <div className="u-input-wrap">
              <input className="u-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} />
              <span className="u-input-post">SOL</span>
            </div>
          </label>
          <div className="u-chips">
            {["0.1", "0.5", "1", "2"].map((v) => (
              <button key={v} className={amount === v ? "on" : ""} onClick={() => setAmount(v)}>
                {v}
              </button>
            ))}
          </div>
          <dl className="u-mini-kv">
            <div>
              <dt>You get about</dt>
              <dd>
                {tokens(buyOut)} ${c.symbol}
              </dd>
            </div>
            <div>
              <dt>Undo straight back</dt>
              <dd className="u-neg">{sol(solIn * (1 - UNDO.feeRate) ** 2, 4)}</dd>
            </div>
          </dl>
          <button className="u-btn u-btn-solid u-btn-block" disabled={busy || !(solIn > 0)} onClick={() => (owner ? start("buy") : openWallet())}>
            {owner ? `Buy with ${solIn || 0} SOL` : "Connect to buy"}
          </button>
        </div>
      )}

      {review && stage === "review" && (
        <div className="u-review">
          {review.side === "sell" ? (
            <p>
              You sell <b>{tokens(review.inTokens ?? 0)} ${c.symbol}</b> back to the curve and get <b>{sol(review.outSol ?? 0, 4)}</b>, and never less
              than {sol(review.minOutSol ?? 0, 4)}. The {pct(UNDO.feeRate, 0)} fee is already taken.
            </p>
          ) : (
            <p>
              You pay <b>{sol(review.inSol ?? 0, 3)}</b> and get <b>{tokens(review.outTokens ?? 0)} ${c.symbol}</b>, never less than {tokens(review.minOutTokens ?? 0)}.
              Undo stays open until bonding.
            </p>
          )}
          <div className="u-review-b">
            <button className="u-btn u-btn-solid" onClick={confirm}>
              Sign in wallet
            </button>
            <button className="u-btn u-btn-ghost" onClick={() => (setReview(null), setStage("idle"))}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {stage !== "idle" && stage !== "review" && <Steps stage={stage === "send" ? "confirm" : stage} steps={STEPS} />}
      {err && <p className="u-err">{err}</p>}
      <p className="u-fine dim">Undo sells back to the curve. It works until the coin bonds, and the fee is always charged. There is no refund.</p>
    </section>
  );
}
