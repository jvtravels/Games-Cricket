import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { useServer } from "../../../api/server";
import { squadApi, type Preset, type PresetList } from "../../../api/squad";
import { navigate } from "../../../nav";
import { useFetched } from "../market/shared";
import { BackBtn } from "../../squad/common";
import { errMsg, Status, useSquadData } from "./shared";

type Msg = { ok: boolean; t: string } | null;

function PresetCard({ p, names, isMain, busy, onApply, onRename, onDelete }: {
  p: Preset; names: Map<string, string>; isMain: boolean; busy: boolean;
  onApply: () => void; onRename: (name: string) => void; onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(p.name);
  const [confirm, setConfirm] = useState(false);
  const id = `preset-${p.id}`;
  return (
    <li className="raise" aria-labelledby={id} style={{ padding: 12, display: "grid", gap: 8, listStyle: "none" }}>
      <div className="row" style={{ gap: 8, alignItems: "baseline" }}>
        <h3 id={id} className="serif" style={{ margin: 0, fontSize: 17, fontWeight: 800, flex: 1, overflowWrap: "anywhere" }}>{p.name}</h3>
        {isMain && <span className="lbl" style={{ color: "#8FB0FF" }}>Main line-up</span>}
        {!p.valid && <span className="lbl" style={{ color: "var(--err)" }}>Can&apos;t be used</span>}
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.xi.map((i) => names.get(i) ?? "Left the club").join(", ")}</div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Impact: {p.bench.map((i) => names.get(i) ?? "Left the club").join(", ")}</div>
      {p.problems.map((t) => <div key={t} style={{ fontSize: 12, color: "var(--err)" }}>{t}</div>)}
      {p.leagues.length > 0 && <div style={{ fontSize: 12 }}>Used in: {p.leagues.map((l) => l.name).join(", ")}</div>}
      {editing ? (
        <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); onRename(name); setEditing(false); }}>
          <label htmlFor={`${id}-name`} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>New name for {p.name}</label>
          <input id={`${id}-name`} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} style={{ flex: 1, minHeight: 44, padding: "0 10px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--card)", color: "var(--text)", fontSize: 14 }} />
          <button className="btn p" type="submit" disabled={busy || !name.trim()} aria-label={`Save new name for ${p.name}`} style={{ minHeight: 44 }}>Save</button>
          <button className="btn s" type="button" onClick={() => { setEditing(false); setName(p.name); }} style={{ minHeight: 44 }}>Cancel</button>
        </form>
      ) : confirm ? (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, flex: 1 }}>Delete {p.name}?{p.leagues.length ? " Those leagues go back to your main line-up." : ""}</span>
          <button className="btn s" type="button" onClick={() => setConfirm(false)} style={{ minHeight: 44 }}>Keep</button>
          <button className="btn p" type="button" disabled={busy} onClick={() => { setConfirm(false); onDelete(); }} style={{ minHeight: 44 }}>Delete</button>
        </div>
      ) : (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button className="btn p" type="button" disabled={busy || !p.valid || isMain} onClick={onApply} aria-label={`Make main: ${p.name}`} style={{ minHeight: 44, flex: 1 }}>Make main</button>
          <button className="btn s" type="button" disabled={busy} onClick={() => setEditing(true)} aria-label={`Rename ${p.name}`} style={{ minHeight: 44 }}>Rename</button>
          <button className="btn s" type="button" disabled={busy} onClick={() => setConfirm(true)} aria-label={`Delete ${p.name}`} style={{ minHeight: 44 }}>Delete</button>
        </div>
      )}
    </li>
  );
}

export function ServerLineups() {
  const { roster, lineup, ready, loading: sqLoading, error: sqError, reload: sqReload } = useSquadData();
  const r = useFetched(() => squadApi.presets(), []);
  const [list, setList] = useState<PresetList | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const data = list ?? r.data;
  const names = new Map((roster?.players ?? []).map((p) => [p.id, p.name]));
  const mainKey = lineup ? `${lineup.xi.join()}|${lineup.bench.join()}` : "";

  const run = async (f: () => Promise<PresetList | void>, ok: string) => {
    setBusy(true); setMsg(null);
    try {
      const out = await f();
      if (out) setList(out); else { setList(null); await r.reload(); }
      setMsg({ ok: true, t: ok });
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setBusy(false);
  };
  const saveCurrent = () => run(async () => { await squadApi.save(name.trim()); setName(""); }, "Line-up saved.");
  const apply = (p: Preset) => run(async () => {
    if (!roster) throw new Error("Squad not loaded");
    await squadApi.apply(p.id, roster.roster_version);
    await useServer.getState().refreshSquad();
  }, `${p.name} is now your main line-up.`);
  const full = !!data && data.items.length >= data.max;

  return (
    <Phone active="" noTabs title="Saved line-ups" sub="Reuse an XI, or pick one per league">
      <BackBtn />
      <Status error={sqError ?? (data ? null : r.error)} loading={(sqLoading && !ready) || (r.loading && !data)} what="saved line-ups" onRetry={() => { void sqReload(); void r.reload(); }} />
      {data && ready && (<>
        <section className="raise" aria-label="Save current line-up" style={{ padding: 12, display: "grid", gap: 8 }}>
          <label htmlFor="new-preset" className="lbl">Save your current line-up as</label>
          <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void saveCurrent(); }}>
            <input id="new-preset" value={name} maxLength={30} placeholder="e.g. Spin-friendly" onChange={(e) => { setName(e.target.value); setMsg(null); }}
              style={{ flex: 1, minHeight: 44, padding: "0 10px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--card)", color: "var(--text)", fontSize: 14 }} />
            <button className="btn p" type="submit" disabled={busy || !name.trim() || full} style={{ minHeight: 44 }}>Save</button>
          </form>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>{data.items.length} of {data.max} saved.{full ? " Delete one to save another." : ""} To change who plays, <button type="button" onClick={() => navigate("s18")} style={{ all: "unset", cursor: "pointer", color: "#8FB0FF", textDecoration: "underline" }}>edit your line-up</button> first.</div>
        </section>

        {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}

        {data.items.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No saved line-ups yet.</div>}
        <ul style={{ margin: 0, padding: 0, display: "grid", gap: 10 }}>
          {data.items.map((p) => (
            <PresetCard key={p.id} p={p} names={names} busy={busy} isMain={`${p.xi.join()}|${p.bench.join()}` === mainKey}
              onApply={() => void apply(p)}
              onRename={(n) => void run(async () => { await squadApi.rename(p.id, n); }, "Renamed.")}
              onDelete={() => void run(() => squadApi.remove(p.id), "Deleted.")} />
          ))}
        </ul>

        <section className="raise" aria-label="Line-up per league" style={{ padding: 12, display: "grid", gap: 8 }}>
          <h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Line-up per league</h2>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Each league uses your main line-up unless you pick a saved one. If a saved line-up can&apos;t be used at kick-off (say a player was sold), your main line-up plays and you get an inbox note. You never forfeit.</div>
          {data.leagues.length === 0 && <div style={{ fontSize: 13 }}>You&apos;re not in a league right now.</div>}
          {data.leagues.map((l) => (
            <div key={l.league_id} className="row" style={{ gap: 8, borderTop: "1px dashed var(--line)", paddingTop: 8 }}>
              <label htmlFor={`lg-${l.league_id}`} style={{ flex: 1, fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>{l.name}</label>
              <select id={`lg-${l.league_id}`} value={l.preset_id ?? ""} disabled={busy}
                onChange={(e) => void run(() => squadApi.assign(l.league_id, e.target.value || null), `${l.name} line-up updated.`)}
                style={{ minHeight: 44, maxWidth: "55%", borderRadius: 6, border: "1px solid var(--line)", background: "var(--card)", color: "var(--text)", fontSize: 14, padding: "0 8px" }}>
                <option value="">Main line-up</option>
                {data.items.map((p) => <option key={p.id} value={p.id} disabled={!p.valid}>{p.name}{p.valid ? "" : " (can't be used)"}</option>)}
              </select>
            </div>
          ))}
        </section>
      </>)}
    </Phone>
  );
}
