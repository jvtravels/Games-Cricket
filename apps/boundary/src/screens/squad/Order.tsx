import { Phone } from "../../ui/kit";
import { Portrait } from "../../ui/game";
import { useGame, lineupIssues } from "../../store";
import type { Player } from "../../game/types";
import { Arrow, BackBtn, Btn, Notice, OvrBadge, issueNotices, sameLineup } from "./common";

export function OrderScreen() {
  const squad = useGame((s) => s.squad);
  const lineup = useGame((s) => s.lineup);
  const saved = useGame((s) => s.savedLineup);
  const setLineup = useGame((s) => s.setLineup);
  const saveLineup = useGame((s) => s.saveLineup);
  const say = useGame((s) => s.say);
  const rows = lineup.xi.map((id) => squad.find((p) => p.id === id)).filter(Boolean) as Player[];
  const changed = !sameLineup(lineup, saved);
  const issues = issueNotices(squad, lineup);
  const move = (i: number, d: -1 | 1) => {
    const xi = [...lineup.xi]; const j = i + d; if (j < 0 || j >= xi.length) return;
    [xi[i], xi[j]] = [xi[j], xi[i]]; setLineup({ ...lineup, xi });
  };
  const movedFrom = (id: string) => saved.xi.indexOf(id) - lineup.xi.indexOf(id);
  return (
    <Phone active="" noTabs title="Batting order" sub="Edits kept on this device until saved">
      <BackBtn />
      {issues.map((n) => <Notice key={n.i} icon="lock" tone="warn" title={n.title} body={n.body} />)}
      <div className="raise" style={{ padding: "0 8px" }}>
        {rows.map((p, i) => {
          const m = movedFrom(p.id);
          return (
            <div key={p.id} className="row" style={{ height: 43, gap: 8, borderTop: i ? "1px solid var(--line)" : "none" }}>
              <span className="serif num" style={{ width: 22, fontSize: 18, fontWeight: 800, color: m ? "var(--pitch-x)" : "var(--pitch-t)", textAlign: "center" }}>{i + 1}</span>
              <Portrait n={p.name} size={32} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="serif" style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                <div style={{ fontSize: 12, fontWeight: m ? 700 : 400, color: m ? "var(--ink)" : "var(--muted)", lineHeight: 1.1 }}>{m ? `Moved ${m > 0 ? "up" : "down"} ${Math.abs(m)}` : p.role}</div>
              </div>
              <OvrBadge ovr={p.ovr} s={28} />
              <Arrow up label={`Move ${p.name} up`} off={i === 0} onClick={() => move(i, -1)} />
              <Arrow up={false} label={`Move ${p.name} down`} off={i === rows.length - 1} onClick={() => move(i, 1)} />
            </div>
          );
        })}
      </div>
      <div className="row" style={{ gap: 8 }}>
        {changed ? <span className="chip warn">Unsaved changes</span> : <span className="chip">Saved</span>}
        <span style={{ fontSize: 12, color: "var(--muted)" }}>Buttons move one place at a time</span>
      </div>
      <div className="row" style={{ gap: 8, marginTop: "auto" }}>
        <Btn kind="s" flex={1} label="Reset" disabled={!changed} onClick={() => setLineup(saved)}>Reset</Btn>
        <Btn flex={2} label="Save order" disabled={!changed || lineupIssues(squad, lineup).length > 0} onClick={() => { if (saveLineup()) say(`Lineup saved, version ${useGame.getState().version}`); }}>Save order</Btn>
      </div>
    </Phone>
  );
}
