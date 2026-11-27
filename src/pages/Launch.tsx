import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { postJSON } from "../lib/api";
import { useSendTx, useSite } from "../lib/site";
import { tokens } from "../lib/format";
import { UNDO, UNDO_CURVE, costToBuy, tokensFor, undoCeiling } from "../../shared/curve";
import { Money, PageHead, Steps, pct } from "../components/U";

type Stage = "idle" | "upload" | "build" | "sign" | "send" | "confirm" | "register" | "done";
const STEPS = [
  { id: "upload", label: "Upload image and details" },
  { id: "build", label: "Build the launch on the UNDO curve" },
  { id: "sign", label: "Approve in your wallet" },
  { id: "confirm", label: "Confirm on chain" },
  { id: "register", label: "Add to UNDO" },
];
const MAX_DEV = Math.floor(costToBuy(UNDO_CURVE, UNDO.maxDevBuyShare) * 10) / 10;
const MAX_IMG = 1_500_000;

function readImage(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(new Error("Could not read the image."));
    r.readAsDataURL(file);
  });
}

export default function Launch() {
  const { publicKey } = useWallet();
  const { openWallet, toast } = useSite();
  const sendTx = useSendTx();
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [imgErr, setImgErr] = useState<string | null>(null);
  const [website, setWebsite] = useState("");
  const [twitter, setTwitter] = useState("");
  const [telegram, setTelegram] = useState("");
  const [dev, setDev] = useState("0");
  const [stage, setStage] = useState<Stage>("idle");
  const [err, setErr] = useState<string | null>(null);
  const [launched, setLaunched] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const sym = symbol.trim().replace(/^\$/, "").toUpperCase();
  const devSol = Math.max(0, Number(dev) || 0);
  const devTokens = tokensFor(UNDO_CURVE, devSol);
  const devTooBig = devSol > MAX_DEV;
  const ready = !!name.trim() && /^[A-Z0-9]{1,10}$/.test(sym) && !!image && !devTooBig;
  const busy = stage !== "idle" && stage !== "done";

  async function pickFile(f: File | undefined) {
    setImgErr(null);
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return setImgErr("Use a PNG, JPG, WEBP or GIF.");
    if (f.size > MAX_IMG) return setImgErr("The image has to be under 1.5 MB.");
    setImage(await readImage(f));
  }

  async function launch() {
    if (!publicKey) return openWallet();
    if (!ready || busy) return;
    setErr(null);
    try {
      setStage("upload");
      const up = await postJSON<{ uri: string }>("/api/upload", { name: name.trim(), symbol: sym, description, website, twitter, telegram, image });
      setStage("build");
      const built = await postJSON<{ tx: string; mint: string }>("/api/build-launch", { owner: publicKey.toBase58(), name: name.trim(), symbol: sym, uri: up.uri, devBuySol: devSol });
      await sendTx(built.tx, (s) => setStage(s === "send" ? "confirm" : s));
      setStage("register");
      await postJSON("/api/coins", { mint: built.mint }).catch(() => toast("Launched. It shows up on UNDO in a moment."));
      setLaunched(built.mint);
      setStage("done");
    } catch (e: any) {
      setErr(String(e?.message || e).replace(/^Error: /, ""));
      setStage("idle");
    }
  }

  return (
    <main className="u-page">
      <div className="u-wrap">
        <PageHead
          kicker="Launch"
          title="Launch a coin people can undo"
          lead="Name, ticker, image. Every coin here gets the same near-flat curve, and you buy at the same price as everyone else."
        />
        <div className="u-launch">
          <div className="u-launch-form">
            <section className="u-panel">
              <h2 className="u-side-h">Your coin</h2>
              <div className="u-row2">
                <label className="u-field">
                  <span>Name</span>
                  <input className="u-input" value={name} maxLength={32} placeholder="Name your coin" onChange={(e) => setName(e.target.value)} />
                </label>
                <label className="u-field">
                  <span>Ticker</span>
                  <div className="u-input-wrap">
                    <span className="u-input-pre">$</span>
                    <input className="u-input has-pre" value={symbol} maxLength={11} placeholder="TICKER" onChange={(e) => setSymbol(e.target.value.toUpperCase())} />
                  </div>
                </label>
              </div>
              <div
                className={`u-drop${drag ? " drag" : ""}${image ? " has" : ""}`}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => (e.preventDefault(), setDrag(true))}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  pickFile(e.dataTransfer.files?.[0]);
                }}
                role="button"
                tabIndex={0}
              >
                {image ? <img src={image} alt="" /> : <span>Drop an image or click to choose. PNG, JPG, WEBP or GIF, under 1.5 MB.</span>}
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
              </div>
              {imgErr && <p className="u-err">{imgErr}</p>}
              <label className="u-field">
                <span>Description</span>
                <textarea className="u-input u-ta" value={description} maxLength={600} placeholder="What is it?" onChange={(e) => setDescription(e.target.value)} />
              </label>
              <div className="u-row3">
                <label className="u-field">
                  <span>Website</span>
                  <input className="u-input" value={website} placeholder="https://" onChange={(e) => setWebsite(e.target.value)} />
                </label>
                <label className="u-field">
                  <span>X</span>
                  <input className="u-input" value={twitter} placeholder="https://x.com/…" onChange={(e) => setTwitter(e.target.value)} />
                </label>
                <label className="u-field">
                  <span>Telegram</span>
                  <input className="u-input" value={telegram} placeholder="https://t.me/…" onChange={(e) => setTelegram(e.target.value)} />
                </label>
              </div>
            </section>

            <section className="u-panel">
              <h2 className="u-side-h">Your buy</h2>
              <p className="u-fine">Optional. You buy in the launch transaction, on the same curve and at the same price as everyone after you. Capped at 5% of supply.</p>
              <label className="u-field">
                <span>Creator buy</span>
                <div className="u-input-wrap">
                  <input className="u-input" inputMode="decimal" value={dev} onChange={(e) => setDev(e.target.value.replace(",", "."))} />
                  <span className="u-input-post">SOL</span>
                </div>
              </label>
              <div className="u-chips">
                {["0", "0.5", "1", "3", String(MAX_DEV)].map((v) => (
                  <button key={v} className={dev === v ? "on" : ""} onClick={() => setDev(v)}>
                    {v === String(MAX_DEV) ? `Max ${v}` : v}
                  </button>
                ))}
              </div>
              <p className={`u-fine${devTooBig ? " u-err" : ""}`}>
                {devTooBig
                  ? `At most ${MAX_DEV} SOL (5% of supply).`
                  : devSol > 0
                    ? `About ${tokens(devTokens)} tokens, ${pct(devTokens / 1e9, 2)} of supply. Your buy can be undone before bonding like anyone else's.`
                    : "No creator buy. You can still buy after launch like anyone else."}
              </p>
            </section>
          </div>

          <aside className="u-launch-side">
            <section className="u-panel">
              <h2 className="u-side-h">Every coin here</h2>
              <dl className="u-mini-kv">
                <div>
                  <dt>Opens at</dt>
                  <dd>
                    <Money s={UNDO_CURVE.openMcSol} />
                  </dd>
                </div>
                <div>
                  <dt>Bonds at</dt>
                  <dd>
                    <Money s={UNDO_CURVE.gradMcSol} />
                  </dd>
                </div>
                <div>
                  <dt>Raises before bonding</dt>
                  <dd>{UNDO_CURVE.raiseSol} SOL</dd>
                </div>
                <div>
                  <dt>Last buyer pays</dt>
                  <dd>+{pct(UNDO.run - 1, 0)} vs first</dd>
                </div>
                <div>
                  <dt>Fee per trade</dt>
                  <dd>{pct(UNDO.feeRate, 2)}</dd>
                </div>
                <div>
                  <dt>Most a buy can lose before bonding</dt>
                  <dd className="u-neg">about {pct(undoCeiling(), 0)}</dd>
                </div>
                <div>
                  <dt>After bonding</dt>
                  <dd>Raydium pool, LP burned</dd>
                </div>
              </dl>
              <button className="u-btn u-btn-solid u-btn-block" disabled={(!ready && !!publicKey) || busy} onClick={launch}>
                {!publicKey ? "Connect to launch" : busy ? "Launching…" : "Launch coin"}
              </button>
              {stage !== "idle" && <Steps stage={stage === "send" ? "confirm" : stage} steps={STEPS} />}
              {err && <p className="u-err">{err}</p>}
              {launched && (
                <p className="u-ok">
                  Live. <Link to={`/c/${launched}`}>Open your coin →</Link>
                </p>
              )}
              <p className="u-fine dim">The curve is written into LaunchLab as a rule for this platform, so no launch here can use another one.</p>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
