import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePoll } from "../lib/hooks";
import type { Board, Coin } from "../lib/api";
import { SAMPLE_BOARD } from "../lib/sample";
import { CoinCard, Empty, PageHead } from "../components/U";

export const TABS = [
  { id: "trending", label: "Trending" },
  { id: "new", label: "New" },
  { id: "bonding", label: "Bonding soon" },
  { id: "undone", label: "Most undone" },
  { id: "bonded", label: "Bonded" },
] as const;
export type TabId = (typeof TABS)[number]["id"];

export function useBoard() {
  const live = usePoll<Board>("/api/coins", 15_000);
  const sample = import.meta.env.VITE_SAMPLE === "1" ? SAMPLE_BOARD : null;
  return { board: live.data ?? sample, error: live.error && !sample ? live.error : null };
}

const activity = (c: Coin) => (c.undo ? c.undo.boughtSol + c.undo.undoneSol : 0);

export function sortFor(tab: TabId, coins: Coin[]) {
  const curve = coins.filter((c) => c.status === "curve");
  switch (tab) {
    case "trending":
      return curve.slice().sort((a, b) => activity(b) - activity(a) || b.fill - a.fill);
    case "new":
      return coins.slice().sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    case "bonding":
      return curve.slice().sort((a, b) => b.fill - a.fill);
    case "undone":
      return coins.filter((c) => (c.undo?.sells ?? 0) > 0).sort((a, b) => (b.undo?.sells ?? 0) - (a.undo?.sells ?? 0));
    case "bonded":
      return coins.filter((c) => c.status !== "curve").sort((a, b) => (b.mcUsd ?? b.mcSol ?? 0) - (a.mcUsd ?? a.mcSol ?? 0));
  }
}

export function Tabs({ tab, onTab }: { tab: TabId; onTab: (t: TabId) => void }) {
  return (
    <div className="u-tabs" role="tablist">
      {TABS.map((t) => (
        <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => onTab(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

const EMPTY: Record<TabId, string> = {
  trending: "No coins on the curve right now.",
  new: "Nothing launched yet.",
  bonding: "No coins on the curve right now.",
  undone: "No undos yet. Every sell before bonding shows up here.",
  bonded: "No coin has bonded yet.",
};

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "trending") as TabId;
  const [q, setQ] = useState("");
  const { board, error } = useBoard();
  const list = useMemo(() => {
    const all = sortFor(tab, board?.coins ?? []);
    const s = q.trim().toLowerCase();
    return s ? all.filter((c) => c.name.toLowerCase().includes(s) || c.symbol.toLowerCase().includes(s) || c.mint === q.trim()) : all;
  }, [board, tab, q]);

  return (
    <main className="u-page">
      <div className="u-wrap">
        <PageHead kicker="Explore" title="Every coin on UNDO" lead="Every coin here starts on the same near-flat curve. Until it bonds, any buy can be undone for about the fees." />
        <div className="u-explore-bar">
          <Tabs tab={tab} onTab={(t) => setParams(t === "trending" ? {} : { tab: t })} />
          <input className="u-input u-search" placeholder="Search name, ticker or CA" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {error && <Empty>Could not read the chain right now. It refreshes on its own.</Empty>}
        {!board && !error && <Empty>Reading the chain…</Empty>}
        {board && list.length === 0 && (
          <Empty>
            {q ? "No match." : EMPTY[tab]} {tab !== "bonded" && <Link to="/launch">Launch a coin →</Link>}
          </Empty>
        )}
        <div className="u-grid">
          {list.map((c) => (
            <CoinCard c={c} key={c.mint} />
          ))}
        </div>
      </div>
    </main>
  );
}
