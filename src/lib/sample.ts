// Placeholder coins, used only when the site is built with VITE_SAMPLE=1 (design previews and QA screenshots).
import type { Board, Coin } from "./api";
import { UNDO_CURVE } from "../../shared/curve";

function ava(a: string, b: string, letter: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g" cx="30%" cy="25%" r="85%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><text x="32" y="41" font-family="Inter,Arial" font-weight="700" font-size="24" text-anchor="middle" fill="rgba(255,255,255,.92)">${letter}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const rows: [string, string, number, string, string, number][] = [
  ["Low Tide", "TIDE", 0.94, "#3c6b73", "#0f1d22", 3.1],
  ["Paper Crane", "CRANE", 0.83, "#b89a7a", "#2a2018", 5.4],
  ["Halfmoon", "HALF", 0.71, "#6e6a9c", "#181629", 2.2],
  ["Glasshouse", "GLASS", 0.58, "#5e8f7d", "#13221c", 7.9],
  ["Northpaw", "PAW", 0.41, "#a0715c", "#24160f", 1.3],
  ["Slow Burn", "SLOW", 0.22, "#8a5a5a", "#211212", 0.6],
  ["Second Wind", "WIND", 1, "#7a8a9a", "#151a20", 26],
  ["Keepsake", "KEEP", 1, "#9a8a6a", "#1f1a12", 40],
];

const now = Date.now();
export const SAMPLE_BOARD: Board = {
  at: now,
  stats: { launched: 8, onCurve: 6, bonded: 2, undos: 41, undoneSol: 23.6, boughtSol: 241.2, wallets: 312 },
  coins: rows.map(([name, symbol, fill, a, b, hours], i): Coin => ({
    mint: `Sample${i}${"1".repeat(36)}`.slice(0, 44),
    poolId: "",
    name,
    symbol,
    image: ava(a, b, symbol.slice(0, 1)),
    creator: "",
    createdAt: now - hours * 3_600_000,
    platformId: "",
    status: fill >= 1 ? "graduated" : "curve",
    mcSol: UNDO_CURVE.openMcSol + (UNDO_CURVE.gradMcSol - UNDO_CURVE.openMcSol) * Math.min(fill, 1) * (fill >= 1 ? 1.6 : 1),
    mcUsd: null,
    fill,
    raiseSol: UNDO_CURVE.raiseSol,
    raisedSol: UNDO_CURVE.raiseSol * fill,
    startMcSol: UNDO_CURVE.openMcSol,
    gradMcSol: UNDO_CURVE.gradMcSol,
    isUndo: true,
    pool: { vA: UNDO_CURVE.virtualA, vB: UNDO_CURVE.virtualB, rA: UNDO_CURVE.soldRate * 1e9 * Math.min(fill, 1), rB: UNDO_CURVE.raiseSol * Math.min(fill, 1) },
    undo: { buys: 20 + i * 7, sells: [9, 4, 12, 2, 6, 1, 5, 2][i], boughtSol: 80 * Math.min(fill, 1), undoneSol: [5.1, 2.2, 7.4, 0.9, 3.3, 0.4, 2.8, 1.5][i], wallets: 30 + i * 5, undoers: [6, 3, 8, 2, 4, 1, 4, 2][i], at: now },
  })),
};

import type { CoinDetail, Treasury } from "./api";

export function sampleDetail(mint: string): CoinDetail | null {
  const coin = SAMPLE_BOARD.coins.find((c) => c.mint === mint) ?? SAMPLE_BOARD.coins[0];
  const w = ["7xKp", "9fRt", "3mQa", "Fh2L", "Bz8N", "Qe5W"];
  return {
    coin,
    trades: Array.from({ length: 12 }, (_, i) => ({
      sig: `s${i}`,
      at: Math.floor(now / 1000) - i * 410,
      wallet: `${w[i % w.length]}${"x".repeat(36)}${i}`,
      side: i % 4 === 1 ? "sell" : "buy",
      sol: [0.5, 1.2, 0.25, 2, 0.8, 0.1][i % 6],
      tokens: [0.5, 1.2, 0.25, 2, 0.8, 0.1][i % 6] * 5_860_000,
    })),
    stats: { buys: coin.undo!.buys, sells: coin.undo!.sells, boughtSol: coin.undo!.boughtSol, soldSol: coin.undo!.undoneSol, wallets: coin.undo!.wallets, undoers: coin.undo!.undoers, at: now },
    mine: null,
    now: Math.floor(now / 1000),
  };
}

export const SAMPLE_TREASURY: Treasury = {
  at: now,
  treasury: "Treas" + "u".repeat(39),
  admin: null,
  balanceSol: 4.212,
  unclaimedFeesSol: 0.861,
  fees: { protocol: 0.0025, platform: 0.0075, split: { burnCoin: 0.004, buyUndo: 0.0035 } },
  burns: SAMPLE_BOARD.coins.slice(0, 4).map((c, i) => ({ sig: `b${i}`, at: Math.floor(now / 1000) - i * 5400, mint: c.mint, amount: [1_840_000, 960_000, 2_210_000, 410_000][i], symbol: c.symbol, name: c.name, isUndoToken: false })),
  totals: SAMPLE_BOARD.coins.slice(0, 4).map((c, i) => ({ mint: c.mint, amount: [1_840_000, 960_000, 2_210_000, 410_000][i], share: [1_840_000, 960_000, 2_210_000, 410_000][i] / 1e9, name: c.name, symbol: c.symbol, image: c.image, isUndoToken: false })),
};
