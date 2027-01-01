import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { api, type BowlPhases } from "../../../api/client";
import { useServer } from "../../../api/server";
import { BackBtn, Btn, Notice } from "../../squad/common";
import { errMsg, isBowler, useSquadData, Status, type P } from "./shared";

const PHASES: { k: keyof BowlPhases; l: string; overs: string }[] = [
  { k: "powerplay", l: "Powerplay", overs: "Overs 1 to 6" },
  { k: "middle", l: "Middle overs", overs: "Overs 7 to 15" },
  { k: "death", l: "Death overs", overs: "Overs 16 to 20" },
];
const MAX = 3;
const EMPTY: BowlPhases = { powerplay: [], middle: [], death: [] };
const same = (a: BowlPhases, b: BowlPhases) => PHASES.every(({ k }) => a[k].join() === b[k].join());

export function ServerBowlPlan() {
  const { roster, lineup, tactics, ready, loading, error, reload } = useSquadData();
  const [plan, setPlan] = useState<BowlPhases>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [synced, setSynced] = useState<typeof tactics>(null);
  if (tactics && tactics !== synced) { setSynced(tactics); setPlan(tactics.bowl_phases); }
  const by = new Map((roster?.players ?? []).map((p) => [p.id, p]));
  const xiBowlers = (lineup?.xi ?? []).map((id) => by.get(id)).filter((p): p is P => !!p && isBowler(p));
  const changed = !!tactics && !same(plan, tactics.bowl_phases);

  const toggle = (k: keyof BowlPhases, id: string) => {
    setMsg(null);
    const cur = plan[k];
    setPlan({ ...plan, [k]: cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX ? cur : [...cur, id] });
  };
  const move = (k: keyof BowlPhases, i: number, d: -1 | 1) => {
    const cur = [...plan[k]];
    [cur[i], cur[i + d]] = [cur[i + d], cur[i]];
    setPlan({ ...plan, [k]: cur });
  };
  const save = async () => {
    if (!tactics) return;
    setSaving(true); setMsg(null);
    try {
      await api.putTactics({ expected_version: tactics.version, captain_id: tactics.captain_id ?? null, vice_id: tactics.vice_id ?? null, bat_plan: tactics.bat_plan, bowl_plan: tactics.bowl_plan, impact_plan: tactics.impact_plan, bowl_phases: plan });
      const e = await useServer.getState().refreshSquad();
      setMsg(e ? { ok: false, t: e } : { ok: true, t: "Bowling plan saved." });
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setSaving(false);
  };

  return (
    <Phone active="" noTabs title="Bowlers by phase" sub="Who you want bowling when">
      <BackBtn label="Back" />
      <Status error={error} loading={loading && !ready} what="your bowling plan" onRetry={reload} />
      {ready && tactics && (<>
        {tactics.bowling_plan_active
          ? <Notice icon="info" tone="info" title="Used in matches" body="When you don't pick a bowler for an over, your plan chooses between the match engine's two best options for that over, in your list's order. The 4-over limit and no back-to-back overs still apply; if neither option is on your list, the engine chooses." />
          : <Notice icon="info" tone="info" title="Saved, not used yet" body="Bowling plans are being balance-tested. Your picks are saved and start working when the feature is switched on. Until then the match engine chooses bowlers." />}
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Pick up to {MAX} bowlers per phase, in order of preference. In a live match you can still choose any bowler yourself.</div>
        {PHASES.map(({ k, l, overs }) => (
          <section key={k} className="raise" aria-label={l} style={{ padding: 12, display: "grid", gap: 8 }}>
            <div><h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{l}</h2><div style={{ fontSize: 12, color: "var(--muted)" }}>{overs}</div></div>
            {plan[k].length > 0 && (
              <ol style={{ margin: 0, paddingLeft: 22, display: "grid", gap: 4 }}>
                {plan[k].map((id, i) => (
                  <li key={id} style={{ fontSize: 14 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <span style={{ flex: 1, fontWeight: 700 }}>{by.get(id)?.name ?? "Left the club"}{by.get(id) && !lineup?.xi.includes(id) ? <span style={{ fontWeight: 400, color: "var(--seam)" }}> (not in XI)</span> : null}</span>
                      <button className="btn s" type="button" disabled={i === 0} onClick={() => move(k, i, -1)} aria-label={`Move ${by.get(id)?.name ?? "bowler"} up in ${l}`} style={{ minHeight: 44, minWidth: 44 }}>↑</button>
                      <button className="btn s" type="button" disabled={i === plan[k].length - 1} onClick={() => move(k, i, 1)} aria-label={`Move ${by.get(id)?.name ?? "bowler"} down in ${l}`} style={{ minHeight: 44, minWidth: 44 }}>↓</button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              {xiBowlers.map((p) => {
                const on = plan[k].includes(p.id);
                return (
                  <button key={p.id} type="button" aria-pressed={on} disabled={!on && plan[k].length >= MAX} onClick={() => toggle(k, p.id)}
                    style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", minHeight: 44, padding: "6px 10px", borderRadius: 6, fontSize: 13, fontWeight: 700, background: on ? "#3D63F5" : "transparent", color: on ? "#fff" : "var(--text)", border: on ? "1px solid #3D63F5" : "1px solid var(--line)", opacity: !on && plan[k].length >= MAX ? 0.5 : 1 }}>
                    {p.name} <span style={{ fontWeight: 400 }}>{p.role === "Fast bowler" ? "Pace" : p.role === "Spinner" ? "Spin" : "AR"} {p.bowling}</span>
                  </button>
                );
              })}
              {xiBowlers.length === 0 && <span style={{ fontSize: 13, color: "var(--muted)" }}>No bowlers in your XI.</span>}
            </div>
          </section>
        ))}
        {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
        <div className="row" style={{ gap: 8 }}>
          <Btn kind="s" flex={1} label="Clear all" disabled={saving || same(plan, EMPTY)} onClick={() => { setPlan(EMPTY); setMsg(null); }}>Clear all</Btn>
          <Btn flex={1.3} label="Save bowling plan" disabled={!changed || saving} onClick={save}>{saving ? "Saving…" : "Save bowling plan"}</Btn>
        </div>
      </>)}
    </Phone>
  );
}
