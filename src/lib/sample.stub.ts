// Production stand-in for sample.ts: no placeholder data ships to the live site.
import type { Board, CoinDetail, Treasury } from "./api";
export const SAMPLE_BOARD: Board | null = null;
export const SAMPLE_TREASURY: Treasury | null = null;
export function sampleDetail(_mint: string): CoinDetail | null {
  return null;
}
