import { rpcBatch } from "./solana";
import { putJson, readJson } from "./store";

// Trades on a coin's LaunchLab curve, read from the chain. Every sell on the curve happens before
// bonding (after bonding a coin trades in its own pool), so every sell here is an undo.

export type Trade = {
  sig: string;
  at: number | null; // unix s
  wallet: string;
  side: "buy" | "sell";
  sol: number; // SOL into (buy) or out of (sell) the curve's vault, trade fees included; no rent or network fee
  tokens: number;
};

export type Activity = {
  v?: number;
  mint: string;
  at: number; // ms, last refresh
  newest: string | null; // newest signature read
  buys: number;
  sells: number;
  boughtSol: number;
  soldSol: number;
  wallets: number;
  undoers: number; // wallets that sold on the curve
  trades: Trade[]; // newest first, capped
  perWallet: Record<string, { in: number; out: number; tokens: number }>; // net per wallet, all read trades
};

type Sig = { signature: string; blockTime: number | null; err: unknown };

const VERSION = 3; // bump to re-read every coin's trades from scratch
const WSOL = "So11111111111111111111111111111111111111112";
const TRADE_LOG = /Program log: Instruction: (Buy|Sell)Exact(In|Out)/;
const KEEP_TRADES = 60;

function keyOf(k: any): string {
  return typeof k === "string" ? k : k?.pubkey ?? "";
}

export function parseTrade(tx: any, mint: string, sig: string): Trade | null {
  if (!tx || tx.meta?.err) return null;
  const logs: string[] = tx.meta?.logMessages || [];
  const hit = logs.map((l) => TRADE_LOG.exec(l)).find(Boolean);
  if (!hit) return null;
  const keys: string[] = (tx.transaction?.message?.accountKeys || []).map(keyOf);
  const wallet = keys[0];
  if (!wallet) return null;
  let tokens = 0;
  for (const b of tx.meta?.postTokenBalances || []) if (b.mint === mint && b.owner === wallet) tokens += Number(b.uiTokenAmount?.uiAmount || 0);
  for (const b of tx.meta?.preTokenBalances || []) if (b.mint === mint && b.owner === wallet) tokens -= Number(b.uiTokenAmount?.uiAmount || 0);
  const side = hit[1] === "Buy" ? "buy" : "sell";
  // Net SOL that moved into (buy) or out of (sell) the curve's vault and fee vaults: what the trade
  // paid or returned, fees included. Account rent (a launch creates the mint, pool and vaults; a
  // first buy opens a token account) is plain lamports and never shows up here.
  const before = new Map<number, number>();
  for (const b of tx.meta?.preTokenBalances || []) if (b.mint === WSOL && b.owner !== wallet) before.set(b.accountIndex, Number(b.uiTokenAmount?.amount || 0));
  let net = 0;
  for (const b of tx.meta?.postTokenBalances || []) {
    if (b.mint !== WSOL || b.owner === wallet) continue;
    net += Number(b.uiTokenAmount?.amount || 0) - (before.get(b.accountIndex) || 0);
  }
  let sol = Math.abs(net) / 1e9;
  if (!sol) {
    const pre = Number(tx.meta?.preBalances?.[0] || 0);
    const post = Number(tx.meta?.postBalances?.[0] || 0);
    sol = Math.abs(post - pre + Number(tx.meta?.fee || 0)) / 1e9; // fallback: the wallet's own change
  }
  return { sig, at: tx.blockTime ?? null, wallet, side, sol, tokens: Math.abs(tokens) };
}

function empty(mint: string): Activity {
  return { v: VERSION, mint, at: 0, newest: null, buys: 0, sells: 0, boughtSol: 0, soldSol: 0, wallets: 0, undoers: 0, trades: [], perWallet: {} };
}

export async function readActivity(mint: string) {
  return readJson<Activity>(`activity/${mint}.json`);
}

// Reads trades newer than the last refresh and folds them in. Capped per call so a busy coin catches up over a few refreshes.
export async function refreshActivity(mint: string, poolId: string, opts: { maxTx?: number } = {}): Promise<Activity> {
  const read = await readActivity(mint);
  const prev = read && read.v === VERSION ? read : empty(mint);
  const [sigs] = await rpcBatch<Sig[]>([
    { method: "getSignaturesForAddress", params: [poolId, { limit: 1000, ...(prev.newest ? { until: prev.newest } : {}) }] },
  ]);
  const fresh = (sigs || []).filter((s) => !s.err);
  if (!fresh.length) {
    const v = { ...prev, at: Date.now() };
    await putJson(`activity/${mint}.json`, v);
    return v;
  }
  // Oldest first, so a capped read keeps going from where it stopped next time.
  const ordered = fresh.slice().reverse().slice(0, opts.maxTx ?? 120);
  const txs = await rpcBatch<any>(
    ordered.map((s) => ({ method: "getTransaction", params: [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }] })),
  );
  const a: Activity = { ...prev, perWallet: { ...prev.perWallet }, trades: prev.trades.slice() };
  let newest = prev.newest;
  ordered.forEach((s, i) => {
    if (txs[i] == null) return; // not readable yet; it will be read on a later refresh
    newest = s.signature;
    const t = parseTrade(txs[i], mint, s.signature);
    if (!t) return;
    const w = (a.perWallet[t.wallet] ||= { in: 0, out: 0, tokens: 0 });
    if (t.side === "buy") {
      a.buys++;
      a.boughtSol += t.sol;
      w.in += t.sol;
      w.tokens += t.tokens;
    } else {
      a.sells++;
      a.soldSol += t.sol;
      w.out += t.sol;
      w.tokens -= t.tokens;
    }
    a.trades.unshift(t);
  });
  a.trades = a.trades.slice(0, KEEP_TRADES);
  a.newest = newest;
  a.wallets = Object.keys(a.perWallet).length;
  a.undoers = Object.values(a.perWallet).filter((w) => w.out > 0).length;
  a.at = Date.now();
  await putJson(`activity/${mint}.json`, a);
  return a;
}

export type UndoStats = { buys: number; sells: number; boughtSol: number; undoneSol: number; wallets: number; undoers: number; at: number };

export function undoStats(a: Activity | null): UndoStats | null {
  if (!a) return null;
  return { buys: a.buys, sells: a.sells, boughtSol: a.boughtSol, undoneSol: a.soldSol, wallets: a.wallets, undoers: a.undoers, at: a.at };
}
