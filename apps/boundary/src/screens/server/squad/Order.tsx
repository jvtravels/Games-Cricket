import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { Portrait } from "../../../ui/game";
import { api } from "../../../api/client";
import { useServer } from "../../../api/server";
import { Arrow, BackBtn, Btn, OvrBadge } from "../../squad/common";
import { errMsg, useSquadData, Status, type P } from "./shared";

export function ServerOrder() {
  const { roster, lineup, ready, loading, error, reload } = useSquadData();
  const [xi, setXi] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  // A new saved lineup from the server resets the draft order (during render, not in an effect).
  const [synced, setSynced] = useState<typeof lineup>(null);
  if (lineup && lineup !== synced) { setSynced(lineup); setXi(lineup.xi); }
  const by = new Map((roster?.players ?? []).map((p) => [p.id, p]));
  const rows = xi.map((id) => by.get(id)).filter((p): p is P => !!p);
  const changed = !!lineup && xi.join() !== lineup.xi.join();
  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= xi.length) return;
    const n = [...xi]; [n[i], n[j]] = [n[j], n[i]]; setXi(n); setMsg(null);
  };
  const moved = (id: string) => (lineup ? lineup.xi.indexOf(id) - xi.indexOf(id) : 0);
  const save = async () => {
    if (!roster || !lineup) return;
    setSaving(true); setMsg(null);
    try {
      await api.putLineup(roster.roster_version, xi, lineup.bench);
      const e = await useServer.getState().refreshSquad();
      setMsg(e ? { ok: false, t: e } : { ok: true, t: "Batting order saved." });
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setSaving(false);
  };
  return (
    <Phone active="" noTabs title="Batting order" sub="Top of the list bats first">
      <BackBtn />
      <Status error={error} loading={loading && !ready} what="your batting order" onRetry={reload} />
      {ready && (
        <>
          <div className="raise" style={{ padding: "0 8px" }}>
            {rows.map((p, i) => {
              const m = moved(p.id);
              return (
                <div key={p.id} className="row" style={{ minHeight: 48, gap: 8, borderTop: i ? "1px solid var(--line)" : "none" }}>
                  <span className="serif num" style={{ width: 22, fontSize: 18, fontWeight: 800, color: m ? "var(--pitch-x)" : "var(--pitch-t)", textAlign: "center" }}>{i + 1}</span>
                  <Portrait n={p.name} size={32} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="serif" style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.1, overflowWrap: "anywhere" }}>{p.name}</div>
                    <div style={{ fontSize: 12, fontWeight: m ? 700 : 400, color: m ? "var(--ink)" : "var(--muted)" }}>{m ? `Moved ${m > 0 ? "up" : "down"} ${Math.abs(m)}` : p.role}</div>
                  </div>
                  <OvrBadge ovr={p.rating} s={28} />
                  <Arrow up label={`Move ${p.name} up`} off={i === 0} onClick={() => move(i, -1)} />
                  <Arrow up={false} label={`Move ${p.name} down`} off={i === rows.length - 1} onClick={() => move(i, 1)} />
                </div>
              );
            })}
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <span className={changed ? "chip warn" : "chip"}>{changed ? "Unsaved changes" : "Saved"}</span>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>Buttons move one place at a time</span>
          </div>
          {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
          <div className="row" style={{ gap: 8, marginTop: "auto" }}>
            <Btn kind="s" flex={1} label="Reset" disabled={!changed || saving} onClick={() => { if (lineup) setXi(lineup.xi); setMsg(null); }}>Reset</Btn>
            <Btn flex={2} label="Save order" disabled={!changed || saving} onClick={save}>{saving ? "Saving…" : "Save order"}</Btn>
          </div>
        </>
      )}
    </Phone>
  );
}
