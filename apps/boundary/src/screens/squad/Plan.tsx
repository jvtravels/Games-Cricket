import { Phone } from "../../ui/kit";
import { useGame } from "../../store";
import type { Approach, Policy } from "../../game/types";
import { BackBtn, SegC } from "./common";

const ITEMS = [{ v: "defend" as Approach, l: "Defend" }, { v: "balanced" as Approach, l: "Balanced" }, { v: "attack" as Approach, l: "Attack" }];
const DESC: Record<Approach, string> = {
  attack: "Take risks for runs and wickets. Higher swings both ways.",
  balanced: "Mix of safe runs and chances. The steady default.",
  defend: "Protect wickets and cut risk. Lower scoring, fewer big swings.",
};
const PH: { k: keyof Policy; t: string; s: string }[] = [
  { k: "pp", t: "Powerplay", s: "Overs 1 to 6" },
  { k: "mid", t: "Middle overs", s: "Overs 7 to 15" },
  { k: "death", t: "Death overs", s: "Overs 16 to 20" },
];

export function PlanScreen() {
  const policy = useGame((s) => s.policy);
  const setPolicy = useGame((s) => s.setPolicy);
  return (
    <Phone active="" noTabs title="Match plan" sub="Saved policy for every match">
      <BackBtn />
      <div className="card" style={{ padding: "10px 12px", borderStyle: "dashed", fontSize: 13 }}>This plan is used automatically when you do not decide an over. Changes save instantly.</div>
      {PH.map((p) => (
        <div key={p.k} className="raise" style={{ padding: 12, display: "grid", gap: 10 }}>
          <div>
            <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{p.t}</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.s}. Chosen: {policy[p.k]}</div>
          </div>
          <SegC label={`${p.t} approach`} items={ITEMS} value={policy[p.k]} onChange={(v) => setPolicy({ ...policy, [p.k]: v })} />
          <div style={{ fontSize: 13 }}>{DESC[policy[p.k]]}</div>
        </div>
      ))}
      <div style={{ fontSize: 12, color: "var(--muted)" }}>If you miss a decision, the saved plan plays at the over boundary. You never control single deliveries.</div>
    </Phone>
  );
}
