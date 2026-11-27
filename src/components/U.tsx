import { type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useSite } from "../lib/site";
import { ago, sol, usd } from "../lib/format";
import type { Coin } from "../lib/api";
import { UNDO_CURVE, undoQuote } from "../../shared/curve";

export const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;

export function Money({ s, digits = 0 }: { s: number | null | undefined; digits?: number }) {
  const { solUsd } = useSite();
  if (s == null || !isFinite(s)) return <>–</>;
  return <>{solUsd > 0 ? usd(s * solUsd) : sol(s, digits)}</>;
}

export function CoinMc({ c }: { c: Coin }) {
  if (c.mcUsd != null) return <>{usd(c.mcUsd)}</>;
  return <Money s={c.mcSol} />;
}

export function Ava({ c, size = 40 }: { c: Pick<Coin, "image" | "symbol">; size?: number }) {
  return c.image ? (
    <img src={c.image} alt="" className="u-ava" style={{ width: size, height: size }} loading="lazy" />
  ) : (
    <span className="u-ava u-ava-t" style={{ width: size, height: size }}>
      {(c.symbol || "?").slice(0, 2)}
    </span>
  );
}

export function Bar({ value }: { value: number }) {
  return (
    <span className="u-bar" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </span>
  );
}

export function Tag({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "accent" | "warn" | "dim" }) {
  return <span className={`u-tag u-tag-${tone}`}>{children}</span>;
}

export function StatusTag({ c }: { c: Coin }) {
  if (c.status === "curve") return <Tag tone="accent">Undo open</Tag>;
  if (c.status === "graduating") return <Tag>Bonding</Tag>;
  return <Tag tone="dim">Bonded</Tag>;
}

// Worst case for a small buy right now: bought at the current fill, everyone else sells first.
export function worstUndo(c: Coin) {
  return undoQuote(UNDO_CURVE, c.fill, 0.1).lossWorst;
}

export function PageHead({ kicker, title, lead, children }: { kicker: string; title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="u-page-h">
      <p className="u-kicker">{kicker}</p>
      <h1 className="u-h1">{title}</h1>
      {lead && <p className="u-page-lead">{lead}</p>}
      {children}
    </header>
  );
}

export function CoinCard({ c }: { c: Coin }) {
  const open = c.status === "curve";
  return (
    <Link to={`/c/${c.mint}`} className="u-ccard">
      <div className="u-ccard-top">
        <Ava c={c} size={48} />
        <div className="u-ccard-t">
          <b>{c.name || "Unnamed"}</b>
          <span>${c.symbol}</span>
        </div>
        <StatusTag c={c} />
      </div>
      {open ? (
        <div className="u-ccard-bond">
          <Bar value={c.fill} />
          <span>{pct(c.fill, 0)}</span>
        </div>
      ) : (
        <div className="u-ccard-bond">
          <Bar value={1} />
          <span>100%</span>
        </div>
      )}
      <dl className="u-ccard-kv">
        <div>
          <dt>Market cap</dt>
          <dd>
            <CoinMc c={c} />
          </dd>
        </div>
        <div>
          <dt>{open ? "Worst-case undo" : "Undos before bond"}</dt>
          <dd className={open ? "u-neg" : ""}>{open ? `−${pct(worstUndo(c), 2)}` : c.undo?.sells ?? "–"}</dd>
        </div>
        <div>
          <dt>Age</dt>
          <dd>{ago(c.createdAt)}</dd>
        </div>
      </dl>
    </Link>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="u-empty">{children}</div>;
}

// Stages a signed transaction goes through, shown while the wallet flow runs.
export type TxStage = "idle" | "build" | "review" | "sign" | "send" | "confirm" | "done";
export function Steps({ stage, steps }: { stage: string; steps: { id: string; label: string }[] }) {
  const at = steps.findIndex((s) => s.id === stage);
  return (
    <ol className="u-steps">
      {steps.map((s, i) => (
        <li key={s.id} className={i < at || stage === "done" ? "done" : i === at ? "now" : ""}>
          <i />
          {s.label}
        </li>
      ))}
    </ol>
  );
}

export function SolscanTx({ sig, children }: { sig: string; children?: ReactNode }) {
  return (
    <a href={`https://solscan.io/tx/${sig}`} target="_blank" rel="noreferrer" className="u-link">
      {children ?? "View"}
    </a>
  );
}

export function SolscanAcc({ addr, children }: { addr: string; children?: ReactNode }) {
  return (
    <a href={`https://solscan.io/account/${addr}`} target="_blank" rel="noreferrer" className="u-link">
      {children ?? addr}
    </a>
  );
}
