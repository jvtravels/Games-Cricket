import { useEffect, useState } from "react";
import { Phone } from "../../ui/kit";
import { PlayerRow } from "../../ui/game";
import { useServer } from "../../api/server";
import { useFocus } from "../../prefs";
import { navigate } from "../../nav";
import { FormTag, useClubForm } from "./profile/Form";

const SR = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;
const MIN = 16, MAX = 22, CMP = 3;
const FILTERS = [
  { v: "all", l: "All" }, { v: "xi", l: "XI" }, { v: "bat", l: "Batters" }, { v: "wk", l: "Keepers" },
  { v: "ar", l: "All-rounders" }, { v: "bowl", l: "Bowlers" },
] as const;
type F = (typeof FILTERS)[number]["v"];
const BAT = ["Opener", "Anchor", "Middle order", "Finisher"];
const TOOLS: { id: string; l: string }[] = [
  { id: "s18", l: "Line-up" }, { id: "s19", l: "Batting order" }, { id: "s54", l: "Captaincy" },
  { id: "s20", l: "Match plan" }, { id: "bowlplan", l: "Bowlers by phase" }, { id: "superover", l: "Super Over picks" }, { id: "playbooks", l: "Playbooks" }, { id: "lineups", l: "Saved line-ups" },
  { id: "analysis", l: "Squad analysis" },
];

export function ServerSquad() {
  const roster = useServer((s) => s.roster);
  const lineup = useServer((s) => s.lineup);
  const status = useServer((s) => s.status);
  const refreshSquad = useServer((s) => s.refreshSquad);
  // The first app load fetches only the roster; the XI filter and the XI/Impact tags need the line-up.
  useEffect(() => { if (roster && !lineup) void refreshSquad(); }, [roster, lineup, refreshSquad]);
  const forms = useClubForm();
  const [filter, setFilter] = useState<F>("all");
  const [cmp, setCmp] = useState<string[] | null>(null);
  const xi = new Set(lineup?.xi ?? []);
  const bench = new Set(lineup?.bench ?? []);
  const all = [...(roster?.players ?? [])].sort((a, b) => b.rating - a.rating);
  const players = all.filter((p) =>
    filter === "all" ? true : filter === "xi" ? xi.has(p.id) : filter === "bat" ? BAT.includes(p.role)
      : filter === "wk" ? p.role === "Wicketkeeper" : filter === "ar" ? p.role === "All-rounder"
        : p.role === "Fast bowler" || p.role === "Spinner");
  const n = all.length;
  const tap = (id: string) => {
    if (cmp) { setCmp(cmp.includes(id) ? cmp.filter((x) => x !== id) : cmp.length >= CMP ? cmp : [...cmp, id]); return; }
    useFocus.getState().set(id); navigate("s16");
  };
  const chip = (on: boolean): React.CSSProperties => ({ all: "unset", cursor: "pointer", boxSizing: "border-box", minHeight: 36, padding: "6px 10px", borderRadius: 6, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", background: on ? "#3D63F5" : "transparent", color: on ? "#fff" : "var(--text)", border: on ? "1px solid #3D63F5" : "1px solid var(--line)" });

  return (
    <Phone active="Squad" title="Squad" sub={roster ? `${n} of ${MAX} players` : ""}>
      {!roster && <div style={{ color: "var(--muted)" }}>{status === "error" ? "Couldn't load your squad." : "Loading your squad…"}</div>}
      {roster && (<>
        <div className="num" style={{ fontSize: 12, color: n <= MIN || n >= MAX ? "var(--seam)" : "var(--muted)" }}>
          Squad size {MIN} to {MAX}. {n <= MIN ? "At the minimum: sign a player before you sell or release." : n >= MAX ? "Full: sell or release before you bid." : `${MAX - n} spaces free.`}
        </div>
        <nav aria-label="Squad tools" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
          {TOOLS.map((t) => <button key={t.id} type="button" className="btn s" onClick={() => navigate(t.id)} style={{ minHeight: 44, whiteSpace: "nowrap", flex: "0 0 auto" }}>{t.l}</button>)}
        </nav>
        <div role="group" aria-label="Filter players" style={{ display: "flex", gap: 6, overflowX: "auto" }}>
          {FILTERS.map((f) => <button key={f.v} type="button" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)} style={chip(filter === f.v)}>{f.l}</button>)}
        </div>
        <div className="row" style={{ gap: 8, alignItems: "center" }}>
          {cmp ? (<>
            <span role="status" style={{ flex: 1, fontSize: 13 }}>{cmp.length < 2 ? `Pick ${2 - cmp.length} more to compare (up to ${CMP}).` : `${cmp.length} picked.`}</span>
            <button type="button" className="btn s" onClick={() => setCmp(null)} style={{ minHeight: 44 }}>Cancel</button>
            <button type="button" className="btn p" disabled={cmp.length < 2} onClick={() => navigate(`compare?ids=${cmp.join(",")}`)} style={{ minHeight: 44 }}>Compare</button>
          </>) : (<>
            <span style={{ flex: 1, fontSize: 12, color: "var(--muted)" }}>{players.length} shown</span>
            <button type="button" className="btn s" onClick={() => setCmp([])} disabled={n < 2} style={{ minHeight: 44 }}>Compare players</button>
          </>)}
        </div>
      </>)}
      {players.map((p) => {
        const slot = xi.has(p.id) ? "XI" : bench.has(p.id) ? "Impact" : null;
        const picked = !!cmp?.includes(p.id);
        const fl = forms.get(p.id)?.label;
        return (
          <button key={p.id} type="button" onClick={() => tap(p.id)} aria-pressed={cmp ? picked : undefined}
            disabled={!!cmp && !picked && cmp.length >= CMP}
            style={{ all: "unset", cursor: "pointer", position: "relative", display: "block", width: "100%", boxSizing: "border-box", borderRadius: 6, outline: picked ? "2px solid #3D63F5" : "none", outlineOffset: -2 }}>
            <PlayerRow n={p.name} role={`${p.role}, ${p.age}`} ovr={p.rating} h={60}
              sub={<span style={{ fontSize: 12, color: "var(--muted)" }}>Potential {p.potential}{slot && <span style={{ marginLeft: 8, fontWeight: 800, color: slot === "XI" ? "#8FB0FF" : "var(--text)" }}>{slot}</span>}{fl && fl !== "neutral" && <span style={{ marginLeft: 8 }}><FormTag l={fl} small /></span>}</span>} />
            {/* The row's own text is its accessible name (WCAG 2.5.3 label in name); this only adds the action. */}
            <span style={SR}>{cmp ? ", select to compare" : ", open profile"}</span>
          </button>
        );
      })}
      {roster && players.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No players match this filter.</div>}
    </Phone>
  );
}
