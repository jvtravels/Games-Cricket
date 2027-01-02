import { useState } from "react";
import { navigate } from "../../nav";
import { api } from "../../api/client";
import { useServer } from "../../api/server";
import { Portrait, PlayerRow } from "../../ui/game";
import { errMsg, lineupProblems, Status, surname, useSquadData, type P } from "../server/squad/shared";
import { Desk, Muted, Panel, ROLE_FILTERS, Seam } from "./parts";

const matches = (f: (typeof ROLE_FILTERS)[number], p: P) =>
  f === "All" || (f === "Keepers" ? p.role === "Wicketkeeper" : f === "All-rounders" ? p.role === "All-rounder" : f === "Bowlers" ? ["Fast bowler", "Spinner"].includes(p.role) : !["Fast bowler", "Spinner", "All-rounder", "Wicketkeeper"].includes(p.role));

export function DesktopSquad() {
  const { roster, lineup, tactics, ready, loading, error, reload } = useSquadData();
  const club = useServer((s) => s.me?.club);
  const [xi, setXi] = useState<string[]>([]);
  const [bench, setBench] = useState<string[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof ROLE_FILTERS)[number]>("All");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  // A new saved lineup from the server resets the draft (during render, not in an effect).
  const [synced, setSynced] = useState<typeof lineup>(null);
  if (lineup && lineup !== synced) { setSynced(lineup); setXi(lineup.xi); setBench(lineup.bench); setSel(null); }

  const players = roster?.players ?? [];
  const by = new Map(players.map((p) => [p.id, p]));
  const get = (ids: string[]) => ids.map((id) => by.get(id)).filter((p): p is P => !!p);
  const rest = players.filter((p) => !xi.includes(p.id) && !bench.includes(p.id)).sort((a, b) => b.rating - a.rating);
  const problems = ready ? lineupProblems(by, xi, bench, club?.country) : [];
  const changed = !!lineup && (xi.join() !== lineup.xi.join() || bench.join() !== lineup.bench.join());
  const zone = (id: string) => (xi.includes(id) ? "xi" : bench.includes(id) ? "bench" : "rest");

  // Same swap rules as the mobile lineup screen; the server validates every save.
  const tap = (id: string) => {
    setMsg(null);
    if (!sel || sel === id) return setSel(sel === id ? null : id);
    const a = zone(sel), b = zone(id);
    if (a === b) return setSel(id);
    const swap = (arr: string[], from: string, to: string) => arr.map((x) => (x === from ? to : x));
    const [inner, outer] = a === "xi" ? [sel, id] : b === "xi" ? [id, sel] : [null, null];
    if (inner && outer) { setXi(swap(xi, inner, outer)); setBench(zone(outer) === "bench" ? swap(bench, outer, inner) : bench); }
    else { const [bn, rs] = a === "bench" ? [sel, id] : [id, sel]; setBench(swap(bench, bn, rs)); }
    setSel(null);
  };
  const save = async () => {
    if (!roster) return;
    setSaving(true); setMsg(null);
    try {
      await api.putLineup(roster.roster_version, xi, bench);
      const e = await useServer.getState().refreshSquad();
      setMsg(e ? { ok: false, t: e } : { ok: true, t: "Lineup saved." });
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setSaving(false);
  };

  const grid = (list: P[], tag: string) => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      {list.filter((p) => matches(filter, p)).map((p) => (
        <button type="button" key={p.id} onClick={() => tap(p.id)} aria-pressed={sel === p.id} aria-label={`${tag}: ${p.name}, ${p.role}, rating ${p.rating}${sel === p.id ? ", selected" : ""}`}
          style={{ all: "unset", cursor: "pointer", display: "block", borderRadius: 6, outline: sel === p.id ? "2px solid var(--pitch-x)" : "none" }}>
          <PlayerRow n={p.name} role={`${p.role}, ${p.age}${tactics?.captain_id === p.id ? ", captain" : tactics?.vice_id === p.id ? ", vice-captain" : ""}`} ovr={p.rating} h={68} sub={<span style={{ fontSize: 12, color: "var(--muted)" }}>Potential {p.potential}</span>} />
        </button>
      ))}
    </div>
  );
  const checks: [string, boolean][] = ready ? [
    ["11 players in the XI", xi.length === 11],
    ["Wicketkeeper in the XI", get(xi).some((p) => p.role === "Wicketkeeper")],
    ["At least 5 bowlers or all-rounders", get(xi).filter((p) => ["Fast bowler", "Spinner", "All-rounder"].includes(p.role)).length >= 5],
    ["5 impact nominees outside the XI", bench.length === 5],
  ] : [];

  return (
    <Desk active="Squad">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 400px", gap: 24, alignItems: "start" }}>
        <section style={{ display: "grid", gap: 18, alignContent: "start", minWidth: 0 }}>
          <div className="row" style={{ justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <div><h1 className="serif" style={{ margin: 0, fontSize: 40 }}>Squad</h1><Muted>{roster ? `${players.length} players${club ? `, ${club.name}` : ""}` : ""}</Muted></div>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }} role="group" aria-label="Filter by role">
              {ROLE_FILTERS.map((f) => <button type="button" key={f} className={filter === f ? "btn p" : "btn s"} aria-pressed={filter === f} style={{ minHeight: 34, padding: "0 12px", fontSize: 13 }} onClick={() => setFilter(f)}>{f}</button>)}
            </div>
          </div>
          <Status error={ready ? null : error} loading={loading && !ready} what="your squad" onRetry={reload} />
          {ready && (
            <>
              <Muted>{sel ? "Now click a player in another group to swap them." : "Click a player, then click one in another group to swap them."}</Muted>
              <div className="lbl">Starting XI, {xi.length} of 11</div>
              {grid(get(xi), "XI")}
              <div className="lbl">Impact bench, {bench.length} of 5</div>
              {bench.length === 0 ? <Muted>No bench players.</Muted> : grid(get(bench), "Bench")}
              {rest.length > 0 && (<><div className="lbl">Rest of squad, {rest.length}</div>{grid(rest, "Squad")}</>)}
            </>
          )}
        </section>
        <aside style={{ display: "grid", gap: 18, alignContent: "start", minWidth: 0 }}>
          <Panel raised title="Lineup check">
            {!ready && <Muted>Loading…</Muted>}
            {checks.map(([t, ok]) => (
              <div key={t} className="row" style={{ gap: 10, alignItems: "flex-start", fontSize: 14 }}>
                <span aria-hidden style={{ width: 22, height: 22, borderRadius: 22, display: "grid", placeItems: "center", flex: "none", fontWeight: 800, background: ok ? "var(--pitch)" : "transparent", border: ok ? 0 : "1.5px dashed var(--pitch-t)", color: ok ? "var(--on-pitch)" : "var(--pitch-t)" }}>{ok ? "✓" : "!"}</span>
                <span>{t}<span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>{ok ? ", met" : ", not met"}</span></span>
              </div>
            ))}
            {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn s" style={{ flex: 1 }} disabled={saving} onClick={() => { setMsg(null); void reload(); }}>Reload latest</button>
              <button type="button" className="btn p" style={{ flex: 1.3, opacity: saving || problems.length > 0 || !changed ? 0.5 : 1 }} disabled={saving || problems.length > 0 || !changed} onClick={() => void save()}>{saving ? "Saving…" : "Save lineup"}</button>
            </div>
            <Muted>The server checks every save.</Muted>
          </Panel>
          <Panel title="Batting order" action={{ label: "Reorder", to: "s19" }}>
            {get(lineup?.xi ?? []).map((p, i) => (
              <div key={p.id}>
                {i > 0 && <div style={{ borderTop: "1px solid var(--line)" }} />}
                <div className="row" style={{ gap: 12, padding: "6px 0" }}><b className="num" style={{ width: 22 }}>{i + 1}</b><Portrait n={p.name} size={30} /><span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>{surname(p.name)}</span><span className="num" style={{ color: "var(--muted)", fontSize: 13 }}>{p.rating}</span></div>
              </div>
            ))}
            {ready && !(lineup?.xi.length) && <Muted>No lineup saved yet.</Muted>}
          </Panel>
          <Panel title="Tactics policy" action={{ label: "Edit plan", to: "s20" }}>
            {!tactics ? <Muted>Loading…</Muted> : (
              <>
                <div className="num" style={{ fontSize: 14, display: "grid", gap: 4 }}>
                  <div className="row" style={{ justifyContent: "space-between" }}><span style={{ color: "var(--muted)" }}>Batting plan</span><b>{tactics.bat_plan}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span style={{ color: "var(--muted)" }}>Bowling plan</span><b>{tactics.bowl_plan}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span style={{ color: "var(--muted)" }}>Impact plan</span><b>{tactics.impact_plan}</b></div>
                </div>
                <Seam />
                <Muted>You set intent between overs. You never control a delivery.</Muted>
                <button type="button" className="btn s" onClick={() => navigate("s54")}>Captain and vice-captain</button>
              </>
            )}
          </Panel>
        </aside>
      </div>
    </Desk>
  );
}
