export async function getJSON<T = any>(url: string): Promise<T> {
  const r = await fetch(url);
  const j = await r.json().catch(() => null);
  if (!r.ok || j == null) throw new Error(j?.error || `Request failed (${r.status})`);
  return j as T;
}

export async function postJSON<T = any>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || `Request failed (${r.status})`);
  return j as T;
}

export type Platform = {
  id: string;
  own: boolean;
  name: string;
  feeRate: number;
  creatorFeeRate: number;
  restrictCurveParam: boolean;
};

export type SiteConfig = {
  ticker: string;
  ca: string | null;
  x: string | null;
  platform: Platform | null;
  ownPlatformExpected: string | null;
  platformAdmin: string | null;
  ruleLive: boolean;
  treasury: string | null;
  protocolFee: number;
  platformFee: number;
  solUsd: number;
};

export type UndoStats = { buys: number; sells: number; boughtSol: number; undoneSol: number; wallets: number; undoers: number; at: number };

export type Coin = {
  mint: string;
  poolId: string;
  name: string;
  symbol: string;
  image: string | null;
  creator: string;
  createdAt: number | null;
  platformId: string;
  status: "curve" | "graduating" | "graduated";
  mcSol: number | null;
  mcUsd: number | null;
  fill: number;
  raiseSol: number;
  raisedSol: number;
  startMcSol: number;
  gradMcSol: number;
  isUndo: boolean;
  pool: { vA: number; vB: number; rA: number; rB: number };
  undo: UndoStats | null;
  website?: string;
  twitter?: string;
  telegram?: string;
  description?: string;
};

export type Board = {
  at: number;
  coins: Coin[];
  stats: { launched: number; onCurve: number; bonded: number; undos: number; undoneSol: number; boughtSol: number; wallets: number };
};

export type Trade = { sig: string; at: number | null; wallet: string; side: "buy" | "sell"; sol: number; tokens: number };

export type CoinDetail = {
  coin: Coin;
  trades: Trade[];
  stats: { buys: number; sells: number; boughtSol: number; soldSol: number; wallets: number; undoers: number; at: number } | null;
  mine: { in: number; out: number; tokens: number } | null;
  now: number;
};

export type Burn = { sig: string; at: number | null; mint: string; amount: number; symbol: string; name: string; isUndoToken: boolean };

export type Treasury = {
  at: number;
  treasury: string | null;
  admin: string | null;
  balanceSol: number | null;
  unclaimedFeesSol: number | null;
  fees: { protocol: number; platform: number; split: { burnCoin: number; buyUndo: number } };
  burns: Burn[];
  totals: { mint: string; amount: number; share: number; name: string; symbol: string; image: string | null; isUndoToken: boolean }[];
};
