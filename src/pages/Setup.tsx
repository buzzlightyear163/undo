import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { getJSON, postJSON } from "../lib/api";
import { useSendTx, useSite } from "../lib/site";
import { ConnectButton } from "../components/Chrome";
import { short, sol } from "../lib/format";

type Status = {
  wallet: string;
  isExpectedWallet: boolean;
  expectedWallet: string | null;
  balanceSol: number | null;
  minSol: number;
  platformId: string;
  platformExists: boolean;
  ruleExists: boolean;
  enforced: boolean;
  done: boolean;
  unclaimedFeesSol: number;
};

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="u-panel">
      <h2 className="u-side-h">{title}</h2>
      {children}
    </section>
  );
}

function Check({ ok, wait, children }: { ok: boolean; wait?: boolean; children: React.ReactNode }) {
  return (
    <li className={`u-chk ${ok ? "ok" : wait ? "wait" : ""}`}>
      <span className="u-chk-i">{ok ? "✓" : ""}</span>
      <span>{children}</span>
    </li>
  );
}

// Admin page (Swedish, for the owner): one approval sets up UNDO's LaunchLab platform and turns the curve rule on.
export default function Setup() {
  const { publicKey } = useWallet();
  const { config } = useSite();
  const sendTx = useSendTx();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<null | "all" | "claim">(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const expected = config?.platformAdmin ?? null;

  const refresh = useCallback(async () => {
    if (!publicKey) return setStatus(null);
    try {
      setStatus(await getJSON<Status>(`/api/setup?owner=${publicKey.toBase58()}`));
    } catch (e: any) {
      setMsg({ tone: "err", text: String(e?.message || e) });
    }
  }, [publicKey]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 10_000);
    return () => clearInterval(t);
  }, [refresh]);

  async function run(step: "all" | "claim") {
    if (!publicKey) return;
    setBusy(step);
    setMsg(null);
    try {
      const b = await postJSON<{ tx: string }>("/api/setup", { owner: publicKey.toBase58(), step, web: window.location.origin, img: `${window.location.origin}/mark-512.png` });
      await sendTx(b.tx);
      setMsg({ tone: "ok", text: step === "all" ? "Klart! UNDO-plattformen är skapad och kurvregeln är på." : "Avgifterna är flyttade till din plånbok." });
      await refresh();
    } catch (e: any) {
      const t = String(e?.message || e);
      setMsg({ tone: "err", text: /reject|denied|cancel/i.test(t) ? "Du avbröt i Phantom. Tryck på knappen igen när du är redo." : t });
    } finally {
      setBusy(null);
    }
  }

  const right = !!status && (!expected || status.wallet === expected);
  const enoughSol = !!status && (status.done || (status.balanceSol ?? 0) >= status.minSol);

  return (
    <main className="u-page">
      <div className="u-wrap u-setup">
        <p className="u-kicker">Setup</p>
        <h1 className="u-h1">Sätt upp UNDO</h1>
        <p className="u-page-lead">Ett godkännande i Phantom skapar din LaunchLab-plattform och skriver in den platta UNDO-kurvan som regel. Avgiften från varje trade (0,75 %) går sedan till din treasury-plånbok.</p>

        <Panel title="Din treasury-plånbok">
          {expected ? (
            <p className="u-fine">
              Sajten väntar på plånboken <b className="u-num">{short(expected, 6)}</b>. Koppla den i Phantom.
            </p>
          ) : (
            <p className="u-fine">Koppla plånboken som ska vara treasury.</p>
          )}

          {!publicKey ? (
            <div className="u-setup-connect">
              <ConnectButton className="u-connect" />
            </div>
          ) : (
            <ul className="u-checks">
              <Check ok={right}>
                {right ? (
                  <>
                    Rätt plånbok kopplad: <span className="u-num">{short(publicKey.toBase58(), 6)}</span>
                  </>
                ) : status ? (
                  <>
                    Fel plånbok kopplad (<span className="u-num">{short(publicKey.toBase58(), 4)}</span>). Öppna Phantom, byt konto till <span className="u-num">{short(expected || "", 4)}</span> och ladda om sidan.
                  </>
                ) : (
                  "Läser plånboken…"
                )}
              </Check>
              <Check ok={enoughSol} wait={!status}>
                {status ? (
                  enoughSol ? (
                    <>SOL i plånboken: {status.done ? "klart" : sol(status.balanceSol ?? 0, 3)}</>
                  ) : (
                    <>
                      Plånboken har {sol(status.balanceSol ?? 0, 3)}. Skicka minst {sol(status.minSol, 2)} dit (0,1 SOL ger marginal). Sidan uppdateras själv.
                    </>
                  )
                ) : (
                  "Läser saldo…"
                )}
              </Check>
              <Check ok={!!status?.platformExists}>Plattformen skapad</Check>
              <Check ok={!!status?.ruleExists && !!status?.enforced}>UNDO-kurvan är regel on chain</Check>
            </ul>
          )}

          {status && !status.done && (
            <button className="u-btn u-btn-solid u-btn-block" disabled={!right || !enoughSol || !!busy} onClick={() => run("all")}>
              {busy === "all" ? "Godkänn i Phantom…" : "Sätt upp UNDO"}
            </button>
          )}
          {status?.done && <div className="u-ok">Klart. UNDO-plattformen är live och kurvregeln är på. Du kan launcha nu.</div>}
          {msg && <p className={msg.tone === "ok" ? "u-ok" : "u-err"}>{msg.text}</p>}
        </Panel>

        {status?.platformExists && right && (
          <Panel title="Avgifter">
            <p className="u-fine">
              Väntar i LaunchLab: <b className="u-num">{sol(status.unclaimedFeesSol, 3)}</b>. Tryck för att flytta dem till din plånbok.
            </p>
            <button className="u-btn u-btn-ghost" disabled={!!busy || !(status.unclaimedFeesSol > 0)} onClick={() => run("claim")}>
              {busy === "claim" ? "Godkänn i Phantom…" : "Hämta avgifter"}
            </button>
          </Panel>
        )}
      </div>
    </main>
  );
}
