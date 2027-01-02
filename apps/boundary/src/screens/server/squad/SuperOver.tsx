import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { api, type SuperOverPicks } from "../../../api/client";
import { useServer } from "../../../api/server";
import { BackBtn, Btn, Notice } from "../../squad/common";
import { errMsg, isBowler, useSquadData, Status, type P } from "./shared";

const MAX_BAT = 3;
const EMPTY: SuperOverPicks = { batters: [], bowler: null };
const same = (a: SuperOverPicks, b: SuperOverPicks) => a.batters.join() === b.batters.join() && (a.bowler ?? null) === (b.bowler ?? null);
/** Server rule (engine v8 can_bowl): bowlers and all-rounders, or a batter with bowling 30+ (a part-timer). */
const canBowl = (p: P) => isBowler(p) || p.bowling >= 30;

const chip = (on: boolean, dim: boolean) => ({
  all: "unset" as const, cursor: "pointer", boxSizing: "border-box" as const, minHeight: 44, padding: "6px 10px", borderRadius: 6, fontSize: 13, fontWeight: 700,
  background: on ? "#3D63F5" : "transparent", color: on ? "#fff" : "var(--text)", border: on ? "1px solid #3D63F5" : "1px solid var(--line)", opacity: dim ? 0.5 : 1,
});

export function ServerSuperOver() {
  const { roster, lineup, tactics, ready, loading, error, reload } = useSquadData();
  const [picks, setPicks] = useState<SuperOverPicks>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [synced, setSynced] = useState<typeof tactics>(null);
  if (tactics && tactics !== synced) { setSynced(tactics); setPicks(tactics.super_over); }
  const by = new Map((roster?.players ?? []).map((p) => [p.id, p]));
  const xi = (lineup?.xi ?? []).map((id) => by.get(id)).filter((p): p is P => !!p);
  const changed = !!tactics && !same(picks, tactics.super_over);

  const toggleBat = (id: string) => {
    setMsg(null);
    const cur = picks.batters;
    setPicks({ ...picks, batters: cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_BAT ? cur : [...cur, id] });
  };
  const save = async () => {
    if (!tactics) return;
    setSaving(true); setMsg(null);
    try {
      await api.putTactics({ expected_version: tactics.version, captain_id: tactics.captain_id ?? null, vice_id: tactics.vice_id ?? null, bat_plan: tactics.bat_plan, bowl_plan: tactics.bowl_plan, impact_plan: tactics.impact_plan, super_over: picks });
      const e = await useServer.getState().refreshSquad();
      setMsg(e ? { ok: false, t: e } : { ok: true, t: "Super Over picks saved." });
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setSaving(false);
  };

  return (
    <Phone active="" noTabs title="Super Over" sub="Who plays if a knockout match is tied">
      <BackBtn label="Back" />
      <Status error={error} loading={loading && !ready} what="your Super Over picks" onRetry={reload} />
      {ready && tactics && (<>
        {tactics.super_over_active
          ? <Notice icon="info" tone="info" title="Used in knockout ties" body="If a playoff match is tied, your picks bat and bowl the Super Over. If a pick can't play (dismissed in an earlier Super Over, or not allowed to bowl again), the match engine chooses instead." />
          : <Notice icon="info" tone="info" title="Saved, not used yet" body="The new Super Over is being balance-tested. Your picks are saved and start working when it is switched on. Until then the match engine chooses." />}
        <section className="raise" aria-label="Super Over batters" style={{ padding: 12, display: "grid", gap: 8 }}>
          <div><h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Batters</h2><div style={{ fontSize: 12, color: "var(--muted)" }}>Up to {MAX_BAT}, in batting order</div></div>
          {picks.batters.length > 0 && (
            <ol style={{ margin: 0, paddingLeft: 22, display: "grid", gap: 4, fontSize: 14, fontWeight: 700 }}>
              {picks.batters.map((id) => <li key={id}>{by.get(id)?.name ?? "Left the club"}{by.get(id) && !lineup?.xi.includes(id) ? <span style={{ fontWeight: 400, color: "var(--seam)" }}> (not in XI)</span> : null}</li>)}
            </ol>
          )}
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {xi.map((p) => {
              const on = picks.batters.includes(p.id);
              const dim = !on && picks.batters.length >= MAX_BAT;
              return <button key={p.id} type="button" aria-pressed={on} disabled={dim} onClick={() => toggleBat(p.id)} style={chip(on, dim)}>{p.name} <span style={{ fontWeight: 400 }}>Bat {p.batting}</span></button>;
            })}
          </div>
        </section>
        <section className="raise" aria-label="Super Over bowler" style={{ padding: 12, display: "grid", gap: 8 }}>
          <div><h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Bowler</h2><div style={{ fontSize: 12, color: "var(--muted)" }}>One bowler for the six balls</div></div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {xi.filter(canBowl).map((p) => {
              const on = picks.bowler === p.id;
              return <button key={p.id} type="button" aria-pressed={on} onClick={() => { setMsg(null); setPicks({ ...picks, bowler: on ? null : p.id }); }} style={chip(on, false)}>{p.name} <span style={{ fontWeight: 400 }}>{isBowler(p) ? "" : "Part-time "}Bowl {p.bowling}</span></button>;
            })}
          </div>
        </section>
        {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
        <div className="row" style={{ gap: 8 }}>
          <Btn kind="s" flex={1} label="Clear picks" disabled={saving || same(picks, EMPTY)} onClick={() => { setPicks(EMPTY); setMsg(null); }}>Clear picks</Btn>
          <Btn flex={1.3} label="Save Super Over picks" disabled={!changed || saving} onClick={save}>{saving ? "Saving…" : "Save picks"}</Btn>
        </div>
      </>)}
    </Phone>
  );
}
