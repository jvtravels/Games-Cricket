import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { Portrait } from "../../../ui/game";
import { api } from "../../../api/client";
import { useServer } from "../../../api/server";
import { BackBtn, Btn, Notice, OvrBadge } from "../../squad/common";
import { errMsg, useSquadData, Status, type P } from "./shared";

export function ServerCaptain() {
  const { roster, lineup, tactics, ready, loading, error, reload } = useSquadData();
  const [cap, setCap] = useState<string | null>(null);
  const [vice, setVice] = useState<string | null>(null);
  const [keeper, setKeeper] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  // A new saved copy from the server resets the draft (during render, not in an effect).
  const [synced, setSynced] = useState<typeof tactics>(null);
  if (tactics && tactics !== synced) { setSynced(tactics); setCap(tactics.captain_id ?? null); setVice(tactics.vice_id ?? null); setKeeper(tactics.keeper_id ?? null); }
  const by = new Map((roster?.players ?? []).map((p) => [p.id, p]));
  const xi = (lineup?.xi ?? []).map((id) => by.get(id)).filter((p): p is P => !!p);
  const changed = !!tactics && (cap !== (tactics.captain_id ?? null) || vice !== (tactics.vice_id ?? null) || keeper !== (tactics.keeper_id ?? null));
  const keepers = xi.filter((p) => p.role === "Wicketkeeper");
  const pick = (id: string, role: "c" | "v") => {
    setMsg(null);
    if (role === "c") { setCap(cap === id ? null : id); if (vice === id) setVice(null); }
    else { setVice(vice === id ? null : id); if (cap === id) setCap(null); }
  };
  const save = async () => {
    if (!tactics) return;
    setSaving(true); setMsg(null);
    try {
      await api.putTactics({ expected_version: tactics.version, captain_id: cap, vice_id: vice, keeper_id: keeper, bat_plan: tactics.bat_plan, bowl_plan: tactics.bowl_plan, impact_plan: tactics.impact_plan });
      const e = await useServer.getState().refreshSquad();
      setMsg(e ? { ok: false, t: e } : { ok: true, t: "Leadership saved." });
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setSaving(false);
  };
  const name = (id: string | null) => (id ? by.get(id)?.name ?? "Not in your squad" : "Not chosen");
  const btn = (on: boolean): React.CSSProperties => ({ all: "unset", cursor: "pointer", boxSizing: "border-box", width: 44, height: 44, borderRadius: 6, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800, background: on ? "var(--pitch)" : "transparent", color: on ? "var(--on-pitch)" : "var(--pitch-t)", border: on ? "1px solid var(--pitch)" : "1px solid var(--line)" });
  return (
    <Phone active="" noTabs title="Captaincy" sub="Captain, vice-captain and keeper">
      <BackBtn />
      <Status error={error} loading={loading && !ready} what="captaincy" onRetry={reload} />
      {ready && tactics && (
        <>
          <Notice icon="info" tone="info" title={tactics.captain_effect ? "Captaincy affects matches" : "No match effect yet"} body={tactics.captain_effect ? "Your captain and vice-captain are used in matches." : "Your choice is saved, but captaincy does not change match results yet."} />
          <div className="raise row" style={{ padding: 10, gap: 16, flexWrap: "wrap" }}>
            <div><div className="lbl">Captain</div><div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>{name(cap)}</div></div>
            <div><div className="lbl">Vice-captain</div><div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>{name(vice)}</div></div>
            <div><div className="lbl">Keeper</div><div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>{keeper ? name(keeper) : keepers.length ? `Not set (${keepers.length} in XI)` : "None in XI"}</div></div>
          </div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>C, VC and WK are designations shown on your team sheet. Matches only require a wicketkeeper somewhere in your XI.</div>
          <div className="raise" style={{ padding: "0 8px" }}>
            {xi.map((p, i) => (
              <div key={p.id} className="row" style={{ minHeight: 48, gap: 10, borderTop: i ? "1px solid var(--line)" : "none" }}>
                <Portrait n={p.name} size={34} round />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="serif" style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.1, overflowWrap: "anywhere" }}>{p.name}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.role}, {p.age}</div>
                </div>
                <OvrBadge ovr={p.rating} s={28} />
                <button style={btn(cap === p.id)} aria-pressed={cap === p.id} aria-label={`C, captain: ${p.name}`} onClick={() => pick(p.id, "c")}>C</button>
                <button style={btn(vice === p.id)} aria-pressed={vice === p.id} aria-label={`VC, vice-captain: ${p.name}`} onClick={() => pick(p.id, "v")}>VC</button>
                {p.role === "Wicketkeeper"
                  ? <button style={btn(keeper === p.id)} aria-pressed={keeper === p.id} aria-label={`WK, keeps wicket: ${p.name}`} onClick={() => { setMsg(null); setKeeper(keeper === p.id ? null : p.id); }}>WK</button>
                  : <span aria-hidden style={{ width: 44 }} />}
              </div>
            ))}
            {xi.length > 0 && keepers.length === 0 && <div role="alert" style={{ padding: 12, fontSize: 13, color: "var(--err)" }}>No wicketkeeper in your XI. Add one in your lineup; the best legal XI plays until you do.</div>}
            {xi.length === 0 && <div style={{ padding: 12, fontSize: 13, color: "var(--muted)" }}>Your XI is empty. Set your lineup first.</div>}
          </div>
          {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
          <Btn label="Save leadership" disabled={!changed || saving} onClick={save} style={{ marginTop: "auto" }}>{saving ? "Saving…" : "Save leadership"}</Btn>
        </>
      )}
    </Phone>
  );
}
