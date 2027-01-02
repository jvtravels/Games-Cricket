import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api } from "../../../api/client";
import { useServer } from "../../../api/server";
import { BackBtn, Btn, SegC } from "../../squad/common";
import { errMsg, useSquadData, Status } from "./shared";

const PLANS = [{ v: "safe", l: "Safe" }, { v: "balanced", l: "Balanced" }, { v: "attack", l: "Attack" }, { v: "adaptive", l: "Adaptive" }] as const;
const IMPACT = [{ v: "manual", l: "Manual" }, { v: "auto", l: "Auto" }] as const;
type Plan = (typeof PLANS)[number]["v"];
type Imp = (typeof IMPACT)[number]["v"];
const asPlan = (s: string): Plan => (PLANS.some((p) => p.v === s) ? (s as Plan) : "adaptive");
const asImp = (s: string): Imp => (s === "auto" ? "auto" : "manual");
const DESC: Record<Plan, string> = {
  safe: "Protect wickets and cut risk.",
  balanced: "A mix of safe runs and chances.",
  attack: "Take risks for runs and wickets.",
  adaptive: "The match engine adjusts as the innings unfolds.",
};

export function ServerPlan() {
  const { tactics, ready, loading, error, reload } = useSquadData();
  const [bat, setBat] = useState<Plan>("adaptive");
  const [bowl, setBowl] = useState<Plan>("adaptive");
  const [imp, setImp] = useState<Imp>("manual");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  // A new saved copy from the server resets the draft (during render, not in an effect).
  const [synced, setSynced] = useState<typeof tactics>(null);
  if (tactics && tactics !== synced) { setSynced(tactics); setBat(asPlan(tactics.bat_plan)); setBowl(asPlan(tactics.bowl_plan)); setImp(asImp(tactics.impact_plan)); }
  const changed = !!tactics && (bat !== tactics.bat_plan || bowl !== tactics.bowl_plan || imp !== tactics.impact_plan);
  const save = async () => {
    if (!tactics) return;
    setSaving(true); setMsg(null);
    try {
      await api.putTactics({ expected_version: tactics.version, captain_id: tactics.captain_id ?? null, vice_id: tactics.vice_id ?? null, bat_plan: bat, bowl_plan: bowl, impact_plan: imp });
      const e = await useServer.getState().refreshSquad();
      setMsg(e ? { ok: false, t: e } : { ok: true, t: "Match plan saved." });
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setSaving(false);
  };
  const card = (title: string, sub: string, el: React.ReactNode, desc: string) => (
    <div className="raise" style={{ padding: 12, display: "grid", gap: 10 }}>
      <div><div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{title}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{sub}</div></div>
      {el}
      <div style={{ fontSize: 13 }}>{desc}</div>
    </div>
  );
  return (
    <Phone active="" noTabs title="Match plan" sub="Saved policy for every match">
      <BackBtn label="Back" />
      <Status error={error} loading={loading && !ready} what="your match plan" onRetry={reload} />
      {ready && tactics && (
        <>
          <div className="card" style={{ padding: "10px 12px", borderStyle: "dashed", fontSize: 13 }}>This plan plays automatically whenever you do not decide an over. You never control single deliveries.</div>
          {card("Batting plan", "Used when your side bats", <SegC label="Batting plan" items={PLANS} value={bat} onChange={(v) => { setBat(v); setMsg(null); }} />, DESC[bat])}
          {card("Bowling plan", "Used when your side bowls", <SegC label="Bowling plan" items={PLANS} value={bowl} onChange={(v) => { setBowl(v); setMsg(null); }} />, DESC[bowl])}
          {card("Impact substitute", "Who decides the swap", <SegC label="Impact substitute" items={IMPACT} value={imp} onChange={(v) => { setImp(v); setMsg(null); }} />, imp === "manual" ? "You choose the Impact substitution during the match. If you don't, none is made." : tactics.super_over_active ? "In overs you don't decide, the engine makes the swap at the start of the second innings: batting second, a batter comes in for a bowler who has finished; bowling second, a bowler comes in for a player who has finished batting." : tactics.auto_impact_active ? "In overs you don't decide, the engine may make the swap: when batting after 4 wickets or when the chase needs more than 10 an over, when bowling from over 13." : "Automatic swaps are switched off for now, so your choice is saved but no swap is made unless you choose one during the match.")}
          <button type="button" className="btn s" onClick={() => navigate("bowlplan")} style={{ minHeight: 44 }}>Choose bowlers by phase</button>
          <button type="button" className="btn s" onClick={() => navigate("superover")} style={{ minHeight: 44 }}>Choose Super Over picks</button>
          <button type="button" className="btn s" onClick={() => navigate("playbooks")} style={{ minHeight: 44 }}>Playbooks: when this happens, do that</button>
          {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
          <Btn label="Save match plan" disabled={!changed || saving} onClick={save} style={{ marginTop: "auto" }}>{saving ? "Saving…" : "Save match plan"}</Btn>
        </>
      )}
    </Phone>
  );
}
