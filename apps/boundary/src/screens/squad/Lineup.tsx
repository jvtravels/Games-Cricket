import { useState } from "react";
import { Phone } from "../../ui/kit";
import { Ico } from "../../ui/art";
import { Portrait, tierOf } from "../../ui/game";
import { useGame, lineupIssues } from "../../store";
import type { Player } from "../../game/types";
import { BackBtn, Btn, Notice, issueNotices, sameLineup, surname } from "./common";

function Slot({ p, empty, label, selected, onClick, cap }: { p?: Player; empty?: boolean; label?: string; selected?: boolean; onClick?: () => void; cap?: boolean }) {
  const t = p ? tierOf(p.ovr) : null;
  return (
    <button onClick={onClick} disabled={empty} aria-pressed={selected} aria-label={empty ? `Empty slot: ${label}` : `${p!.name}, ${p!.role}, rating ${p!.ovr}${cap ? ", captain" : ""}${selected ? ", selected" : ""}`} style={{ all: "unset", cursor: empty ? "default" : "pointer", width: 78, display: "grid", justifyItems: "center", gap: 3 }}>
      {empty ? (
        <span style={{ width: 52, height: 52, borderRadius: 52, border: "2px dashed var(--bail)", display: "grid", placeItems: "center", color: "var(--bail)", background: "rgba(11,12,18,.5)" }}><Ico n="user" size={24} /></span>
      ) : (
        <span style={{ position: "relative", display: "block", width: 52, height: 52 }}>
          <span style={{ display: "block", borderRadius: 52, overflow: "hidden", width: 52, height: 52, border: selected ? "2px solid var(--bail)" : "2px solid var(--pitch-t)", boxShadow: selected ? "0 0 0 2px rgba(255,176,32,.35)" : undefined }}><Portrait n={p!.name} size={48} /></span>
          <span className="serif num" style={{ position: "absolute", right: -6, bottom: -2, minWidth: 22, height: 20, padding: "0 4px", borderRadius: 6, background: t!.c, color: t!.ink, fontSize: 13, fontWeight: 800, display: "grid", placeItems: "center", border: "1.5px solid #0B0C12" }}>{p!.ovr}</span>
          {cap && <span className="serif" style={{ position: "absolute", left: -6, top: -4, minWidth: 18, height: 18, borderRadius: 6, background: "var(--pitch)", color: "#fff", fontSize: 12, fontWeight: 800, display: "grid", placeItems: "center", border: "1.5px solid #0B0C12" }}>C</span>}
        </span>
      )}
      <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.1, color: empty ? "var(--bail)" : "var(--ink)", whiteSpace: "nowrap" }}>{empty ? label : surname(p!.name)}</span>
    </button>
  );
}

export function LineupScreen() {
  const squad = useGame((s) => s.squad);
  const lineup = useGame((s) => s.lineup);
  const saved = useGame((s) => s.savedLineup);
  const version = useGame((s) => s.version);
  const clubName = useGame((s) => s.clubName);
  const setLineup = useGame((s) => s.setLineup);
  const saveLineup = useGame((s) => s.saveLineup);
  const say = useGame((s) => s.say);
  const [sel, setSel] = useState<string | null>(null);

  const byId = (id: string) => squad.find((p) => p.id === id);
  const xi = lineup.xi.map(byId).filter(Boolean) as Player[];
  const inXi = new Set(lineup.xi);
  const pool = squad.filter((p) => !inXi.has(p.id));
  const nominees = [...lineup.bench.map(byId).filter((p): p is Player => !!p && !inXi.has(p.id)), ...pool.filter((p) => !lineup.bench.includes(p.id))].slice(0, 5);
  const rest = pool.filter((p) => !nominees.some((n) => n.id === p.id));
  const notices = issueNotices(squad, lineup);
  const valid = lineupIssues(squad, lineup).length === 0;
  const changed = !sameLineup(lineup, saved);

  const swap = (xiId: string, inId: string) => {
    const nx = lineup.xi.map((id) => (id === xiId ? inId : id));
    const bench = [...lineup.bench.filter((id) => id !== inId), xiId].slice(0, 5);
    setLineup({ ...lineup, xi: nx, bench });
    setSel(null);
  };
  const tap = (id: string, inside: boolean) => {
    if (!sel) return setSel(id);
    if (sel === id) return setSel(null);
    const selInside = inXi.has(sel);
    if (selInside === inside) return setSel(id);
    swap(selInside ? sel : id, selInside ? id : sel);
  };

  const keeperIdx = xi.findIndex((p) => p.role === "Wicketkeeper");
  const keeper = keeperIdx >= 0 ? xi[keeperIdx] : undefined;
  const others = xi.filter((p) => p !== keeper);
  const sl = (p: Player) => <Slot key={p.id} p={p} selected={sel === p.id} cap={lineup.captain === p.id} onClick={() => tap(p.id, true)} />;
  const rowStyle = { display: "flex", justifyContent: "space-around", position: "relative" } as const;

  return (
    <Phone active="" noTabs title="Lineup" sub={`${clubName}, version ${version}`}>
      <BackBtn />
      {notices.map((n) => <Notice key={n.i} icon="lock" tone="warn" title={n.title} body={n.body} />)}
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{sel ? "Now tap a player on the other side to swap." : "Tap an XI player, then tap a squad player to swap them in."}</div>
      <div style={{ borderRadius: 10, padding: "12px 6px 10px", display: "grid", gap: 14, background: "radial-gradient(ellipse at 50% 45%, #27377F 0%, #141B45 75%)", border: "1px dashed rgba(255,176,32,.45)" }} aria-label={`Starting XI, 11 slots, ${xi.length} filled`}>
        <div style={rowStyle}>{others.slice(0, 4).map(sl)}</div>
        <div style={rowStyle}>
          {others.slice(4, 5).map(sl)}
          {keeper ? sl(keeper) : <Slot empty label="Keeper" />}
          {others.slice(5, 6).map(sl)}
        </div>
        <div style={rowStyle}>{others.slice(6, 10).map(sl)}</div>
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Impact bench, five nominees</span>
        <span className="chip num">{nominees.length} of 5</span>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
        {nominees.map((p) => (
          <button key={p.id} onClick={() => tap(p.id, false)} aria-pressed={sel === p.id} aria-label={`Bench: ${p.name}, ${p.role}, rating ${p.ovr}`} className="raise" style={{ all: "unset", cursor: "pointer", width: 62, padding: "6px 0 5px", display: "grid", justifyItems: "center", gap: 3, borderRadius: 8, background: "var(--card)", border: sel === p.id ? "1.5px solid var(--bail)" : "1px solid var(--line)" }}>
            <Portrait n={p.name} size={40} round />
            <span style={{ fontSize: 12, fontWeight: 700 }}>{surname(p.name)}</span>
          </button>
        ))}
        {nominees.length === 0 && <span style={{ fontSize: 12, color: "var(--muted)" }}>No players outside the XI yet.</span>}
      </div>
      {rest.length > 0 && (
        <>
          <div className="lbl">Rest of squad</div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {rest.map((p) => (
              <button key={p.id} onClick={() => tap(p.id, false)} aria-pressed={sel === p.id} aria-label={`Squad: ${p.name}, ${p.role}, rating ${p.ovr}`} style={{ all: "unset", cursor: "pointer", width: 62, padding: "6px 0 5px", display: "grid", justifyItems: "center", gap: 3, borderRadius: 8, background: "var(--card)", border: sel === p.id ? "1.5px solid var(--bail)" : "1px solid var(--line)" }}>
                <Portrait n={p.name} size={40} round />
                <span style={{ fontSize: 12, fontWeight: 700 }}>{surname(p.name)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div style={{ flex: 1 }} />
      {!valid && <div className="row" style={{ gap: 8, fontSize: 12, color: "var(--bail)", justifyContent: "center" }}><Ico n="lock" size={16} />Save is off: fix the issues above</div>}
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="s" flex={1} label="Reload latest" onClick={() => { setLineup(saved); setSel(null); }}>Reload latest</Btn>
        <Btn flex={1.3} label="Save lineup" disabled={!valid || !changed} onClick={() => { if (saveLineup()) say(`Lineup saved, version ${useGame.getState().version}`); }}>Save lineup</Btn>
      </div>
    </Phone>
  );
}
