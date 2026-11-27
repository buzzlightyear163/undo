import { useState } from "react";
import { Link } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { usePoll } from "../lib/hooks";
import { postJSON } from "../lib/api";
import { useSendTx, useSite } from "../lib/site";
import { short, sol, tokens } from "../lib/format";
import type { Board, Treasury as T } from "../lib/api";
import { SAMPLE_TREASURY } from "../lib/sample";
import { UNDO } from "../../shared/curve";
import { Empty, PageHead, SolscanAcc, pct } from "../components/U";

export default function Treasury() {
  const live = usePoll<T>("/api/treasury", 30_000);
  const data = live.data ?? (import.meta.env.VITE_SAMPLE === "1" ? SAMPLE_TREASURY : null);
  const error = data ? null : live.error;
  const { config } = useSite();
  const { publicKey } = useWallet();
  const me = publicKey?.toBase58();
  const isAdmin = !!me && (me === data?.admin || me === data?.treasury);
  return (
    <main className="u-page">
      <div className="u-wrap">
        <PageHead
          kicker="Treasury"
          title="Where the fee goes"
          lead={`Every trade on a curve pays ${pct(UNDO.feeRate, 2)}. Raydium keeps ${pct(UNDO.protocolFee, 2)}. The other ${pct(UNDO.platformFee, 2)} lands here and is spent on two things, in the open.`}
        />
        <div className="u-split">
          <div className="u-split-i">
            <b>{pct(UNDO.split.burnCoin, 2)}</b>
            <span>buys back the coin that was traded and burns it</span>
          </div>
          <div className="u-split-i">
            <b>{pct(UNDO.split.buyUndo, 2)}</b>
            <span>buys back $UNDO and burns it</span>
          </div>
          <div className="u-split-i dim">
            <b>{pct(UNDO.protocolFee, 2)}</b>
            <span>Raydium LaunchLab's protocol fee</span>
          </div>
        </div>

        <section className="u-panel">
          <header className="u-panel-h">
            <h2>Treasury</h2>
            {data?.treasury && <SolscanAcc addr={data.treasury}>{short(data.treasury, 6)} ↗</SolscanAcc>}
          </header>
          {error && !data && <Empty>Could not read the chain right now.</Empty>}
          {!data?.treasury && data && <Empty>The treasury wallet is set when the platform goes live.</Empty>}
          <dl className="u-kv4">
            <div>
              <dt>Balance</dt>
              <dd>{data?.balanceSol != null ? sol(data.balanceSol, 3) : "–"}</dd>
            </div>
            <div>
              <dt>Fees waiting in LaunchLab</dt>
              <dd>{data?.unclaimedFeesSol != null ? sol(data.unclaimedFeesSol, 3) : "–"}</dd>
            </div>
            <div>
              <dt>Burns</dt>
              <dd>{data ? data.burns.length : "–"}</dd>
            </div>
            <div>
              <dt>Coins burned</dt>
              <dd>{data ? data.totals.length : "–"}</dd>
            </div>
          </dl>
          <p className="u-fine">
            Buybacks and burns are signed by hand from this wallet, then show up on the <Link to="/burns">burn page</Link> straight from the chain. Nothing here
            runs on a timer.
          </p>
        </section>

        {isAdmin && <AdminTools ca={config?.ca ?? null} />}
      </div>
    </main>
  );
}

function AdminTools({ ca }: { ca: string | null }) {
  const { publicKey } = useWallet();
  const sendTx = useSendTx();
  const board = usePoll<Board>("/api/coins", 60_000);
  const [mint, setMint] = useState(ca ?? "");
  const [amount, setAmount] = useState("0.1");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  async function run(step: "claim" | "buyback" | "burn") {
    if (!publicKey) return;
    setBusy(step);
    setMsg(null);
    try {
      const url = step === "claim" ? "/api/setup" : "/api/treasury";
      const body = step === "claim" ? { owner: publicKey.toBase58(), step } : { owner: publicKey.toBase58(), step, mint: mint.trim(), sol: Number(amount) };
      const r = await postJSON<{ tx: string; outTokens?: number; amount?: number }>(url, body);
      await sendTx(r.tx);
      setMsg({
        ok: true,
        t: step === "claim" ? "Fees moved to the treasury." : step === "buyback" ? `Bought back about ${tokens(r.outTokens ?? 0)}. Now burn them.` : `Burned ${tokens(r.amount ?? 0)}.`,
      });
    } catch (e: any) {
      setMsg({ ok: false, t: String(e?.message || e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="u-panel u-admin">
      <header className="u-panel-h">
        <h2>Treasury tools</h2>
        <span className="dim u-small">only shown to the treasury wallet</span>
      </header>
      <div className="u-admin-row">
        <button className="u-btn u-btn-ghost" disabled={!!busy} onClick={() => run("claim")}>
          {busy === "claim" ? "Approve in wallet…" : "1. Claim fees from LaunchLab"}
        </button>
      </div>
      <div className="u-row2">
        <label className="u-field">
          <span>Coin to buy back</span>
          <input className="u-input" value={mint} placeholder="Mint address" onChange={(e) => setMint(e.target.value)} list="u-mints" />
          <datalist id="u-mints">
            {ca && <option value={ca}>$UNDO</option>}
            {board.data?.coins.map((c) => (
              <option key={c.mint} value={c.mint}>
                ${c.symbol}
              </option>
            ))}
          </datalist>
        </label>
        <label className="u-field">
          <span>SOL to spend</span>
          <div className="u-input-wrap">
            <input className="u-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} />
            <span className="u-input-post">SOL</span>
          </div>
        </label>
      </div>
      <div className="u-admin-row">
        <button className="u-btn u-btn-solid" disabled={!!busy || !mint.trim()} onClick={() => run("buyback")}>
          {busy === "buyback" ? "Approve in wallet…" : "2. Buy back"}
        </button>
        <button className="u-btn u-btn-accent" disabled={!!busy || !mint.trim()} onClick={() => run("burn")}>
          {busy === "burn" ? "Approve in wallet…" : "3. Burn everything held"}
        </button>
      </div>
      {msg && <p className={msg.ok ? "u-ok" : "u-err"}>{msg.t}</p>}
      <p className="u-fine dim">On the curve the buyback goes through LaunchLab; after bonding through Raydium's router. Every step is signed in your wallet.</p>
    </section>
  );
}
