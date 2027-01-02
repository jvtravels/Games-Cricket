import { Phone } from "../../ui/kit";
import { Raise, PlayerRow } from "../../ui/game";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { Notice, issueNotices } from "./common";

export function SquadScreen() {
  const squad = useGame((s) => s.squad);
  const saved = useGame((s) => s.savedLineup);
  const issues = issueNotices(squad, saved);
  const xi = new Set(saved.xi);
  const sorted = [...squad].sort((a, b) => Number(xi.has(b.id)) - Number(xi.has(a.id)) || b.ovr - a.ovr);
  const links: [string, string][] = [["Lineup", "s18"], ["Batting order", "s19"], ["Match plan", "s20"], ["Captain", "s54"], ["Profiles", "s16"]];
  return (
    <Phone active="Squad" title="Squad" sub={`${squad.length} players, 16 to 22 allowed`}>
      {issues.slice(0, 1).map((n) => <Notice key={n.i} icon="lock" tone="warn" title={n.title} body={n.body} />)}
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        {links.map(([l, id]) => <button key={id} className="chip" onClick={() => navigate(id)} aria-label={l} style={{ height: 44, cursor: "pointer", background: "var(--pitch)", borderColor: "var(--pitch)", color: "var(--on-pitch)" }}>{l}</button>)}
      </div>
      {sorted.map((p) => {
        const inXi = xi.has(p.id);
        const cap = saved.captain === p.id;
        return (
          <button key={p.id} onClick={() => navigate("s18")} aria-label={`${p.name}, ${p.role}, ${inXi ? "in the XI" : "on the bench"}. Open lineup`} style={{ all: "unset", cursor: "pointer", display: "block" }}>
            <PlayerRow n={p.name} role={`${p.role}, ${p.age}`} ovr={p.ovr} h={60} sub={<span style={{ fontSize: 12, color: "var(--muted)" }}>Pot {p.pot}</span>} right={<span style={{ display: "grid", gap: 4, justifyItems: "end" }}>{cap && <span className="chip" style={{ height: 20, fontSize: 12 }}>C</span>}<span className={inXi ? "chip" : "chip gate"} style={{ height: 22, fontSize: 12, ...(inXi ? { background: "var(--pitch)", borderColor: "var(--pitch)", color: "var(--on-pitch)" } : {}) }}>{inXi ? "XI" : "Bench"}</span></span>} />
          </button>
        );
      })}
      <Raise style={{ padding: "6px 12px", fontSize: 12, color: "var(--muted)" }}>Tap a player to edit the lineup.</Raise>
    </Phone>
  );
}
