import { Phone } from "../../ui/kit";
import { Portrait } from "../../ui/game";
import { useGame, lineupIssues } from "../../store";
import type { Player } from "../../game/types";
import { BackBtn, Btn, Notice, OvrBadge, issueNotices, sameLineup } from "./common";

export function CaptainScreen() {
  const squad = useGame((s) => s.squad);
  const lineup = useGame((s) => s.lineup);
  const saved = useGame((s) => s.savedLineup);
  const setLineup = useGame((s) => s.setLineup);
  const saveLineup = useGame((s) => s.saveLineup);
  const say = useGame((s) => s.say);
  const xi = lineup.xi.map((id) => squad.find((p) => p.id === id)).filter(Boolean) as Player[];
  const cap = xi.find((p) => p.id === lineup.captain);
  const changed = !sameLineup(lineup, saved);
  const issues = issueNotices(squad, lineup);
  return (
    <Phone active="" noTabs title="Captaincy" sub="Choose from your XI">
      <BackBtn />
      {issues.map((n) => <Notice key={n.i} icon="lock" tone="warn" title={n.title} body={n.body} />)}
      <div className="raise glow row" style={{ padding: 10, gap: 10 }} aria-label={`Captain: ${cap ? cap.name : "none"}`}>
        {cap ? <Portrait n={cap.name} size={46} round /> : <span style={{ width: 46, height: 46, borderRadius: 46, border: "2px dashed var(--pitch-t)" }} />}
        <div><div className="lbl">Captain</div><div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{cap ? cap.name : "Not chosen"}</div></div>
      </div>
      <div className="raise" style={{ padding: "0 8px" }} role="radiogroup" aria-label="Captain">
        {xi.map((p, i) => {
          const on = p.id === lineup.captain;
          return (
            <button key={p.id} role="radio" aria-checked={on} aria-label={`Captain: ${p.name}`} onClick={() => setLineup({ ...lineup, captain: p.id })} className="row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", minHeight: 48, display: "flex", alignItems: "center", gap: 10, borderTop: i ? "1px solid var(--line)" : "none" }}>
              <Portrait n={p.name} size={34} round />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="serif" style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.1 }}>{p.name}</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.role}, {p.age}</div>
              </div>
              <OvrBadge ovr={p.ovr} s={28} />
              <span style={{ width: 40, height: 30, borderRadius: 6, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800, background: on ? "var(--pitch)" : "transparent", color: on ? "var(--on-pitch)" : "var(--pitch-t)", border: on ? "1px solid var(--pitch)" : "1px solid var(--line)" }}>C</span>
            </button>
          );
        })}
      </div>
      <Btn label="Save captain" disabled={!changed || lineupIssues(squad, lineup).length > 0} onClick={() => { if (saveLineup()) say(`Lineup saved, version ${useGame.getState().version}`); }} style={{ marginTop: "auto" }}>Save captain</Btn>
    </Phone>
  );
}
