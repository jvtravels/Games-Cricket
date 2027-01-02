import { useEffect, useState } from "react";
import { Phone } from "../../../ui/kit";
import { api } from "../../../api/client";
import { playbookApi, response, sideLabel, situation, type Playbook, type PlaybookDraft, type PlaybookRule, type Playbooks, type Trigger } from "../../../api/playbooks";
import { BackBtn, Btn, Notice, SegC } from "../../squad/common";
import { errMsg } from "./shared";

// Tactical playbooks (policy playbook-v1): ordered "when this happens, do that" instructions the match follows
// in every over the manager doesn't decide. A live decision always wins over the playbook.

const field: React.CSSProperties = { minHeight: 44, padding: "0 10px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15, width: "100%", boxSizing: "border-box" };
const SCOPES = [{ v: "any", l: "Every match" }, { v: "league", l: "One league" }, { v: "opponent", l: "One club" }] as const;
const scopeText = (p: Playbook) => (p.scope === "league" ? `League: ${p.scope_name ?? "a league"}` : p.scope === "opponent" ? `Against ${p.scope_name ?? "a club"}` : "Every match");
type Opt = { id: string; name: string };

function Select({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label htmlFor={id} style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>{label}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} style={field}>{children}</select>
    </label>
  );
}

/** Leagues the club has joined and the clubs met in them: the only scopes the server accepts. */
function useScopeOptions(me: string | null) {
  const [leagues, setLeagues] = useState<Opt[]>([]);
  const [clubs, setClubs] = useState<Opt[]>([]);
  useEffect(() => {
    let on = true;
    (async () => {
      const mine = await api.myLeagues();
      const ls = new Map<string, string>();
      mine.forEach((s) => ls.set(s.league_id, s.league_name));
      const cs = new Map<string, string>();
      const recent = mine.filter((s) => s.status !== "cancelled").slice(0, 6);
      for (const t of await Promise.all(recent.map((s) => api.standings(s.id).catch(() => [])))) t.forEach((r) => { if (r.club_id !== me) cs.set(r.club_id, r.name); });
      if (on) { setLeagues([...ls].map(([id, name]) => ({ id, name }))); setClubs([...cs].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))); }
    })().catch(() => {});
    return () => { on = false; };
  }, [me]);
  return { leagues, clubs };
}

function RuleAdder({ triggers, onAdd, disabled }: { triggers: Trigger[]; onAdd: (r: PlaybookRule) => void; disabled: boolean }) {
  const [when, setWhen] = useState(triggers[0]?.when ?? "");
  const t = triggers.find((x) => x.when === when);
  const [at, setAt] = useState<number | null>(t?.at?.[0] ?? null);
  const [does, setDoes] = useState(t?.do[0] ?? "");
  const pick = (w: string) => { const n = triggers.find((x) => x.when === w); setWhen(w); setAt(n?.at?.[0] ?? null); setDoes(n?.do[0] ?? ""); };
  if (!t) return null;
  return (
    <div className="card" style={{ padding: 12, display: "grid", gap: 8, borderStyle: "dashed" }}>
      <div className="lbl">Add an instruction</div>
      <Select id="pb-when" label="When" value={when} onChange={pick}>
        {(["bat", "bowl"] as const).map((side) => (
          <optgroup key={side} label={sideLabel(side)}>
            {triggers.filter((x) => x.side === side).map((x) => <option key={x.when} value={x.when}>{situation(x.when, x.at ? "N" : null)}</option>)}
          </optgroup>
        ))}
      </Select>
      {t.at && (
        <Select id="pb-at" label="Threshold" value={String(at ?? t.at[0])} onChange={(v) => setAt(Number(v))}>
          {t.at.map((n) => <option key={n} value={n}>{situation(when, n)}</option>)}
        </Select>
      )}
      <Select id="pb-do" label="Then" value={does} onChange={setDoes}>
        {t.do.map((d) => <option key={d} value={d}>{response(d, at)}</option>)}
      </Select>
      <Btn kind="s" label="Add instruction" disabled={disabled} onClick={() => onAdd({ when, at: t.at ? (at ?? t.at[0]) : null, do: does })}>Add instruction</Btn>
    </div>
  );
}

function Editor({ data, pb, me, onDone }: { data: Playbooks; pb: Playbook | null; me: string | null; onDone: (msg: string) => void }) {
  const [d, setD] = useState<PlaybookDraft>(pb ? { name: pb.name, rules: pb.rules, scope: pb.scope, scope_id: pb.scope_id } : { name: "", rules: [], scope: "any", scope_id: null });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { leagues, clubs } = useScopeOptions(me);
  const set = (p: Partial<PlaybookDraft>) => { setD({ ...d, ...p }); setErr(null); };
  const move = (i: number, by: -1 | 1) => { const r = [...d.rules]; [r[i], r[i + by]] = [r[i + by], r[i]]; set({ rules: r }); };
  const sideOf = (w: string) => data.triggers.find((t) => t.when === w)?.side ?? "bat";
  const withCurrent = (opts: Opt[]) => (pb?.scope_id && pb.scope === d.scope && !opts.some((o) => o.id === pb.scope_id) ? [{ id: pb.scope_id, name: pb.scope_name ?? "Current" }, ...opts] : opts);
  const scopeOpts = d.scope === "league" ? withCurrent(leagues) : d.scope === "opponent" ? withCurrent(clubs) : [];
  const save = async () => {
    setSaving(true); setErr(null);
    try {
      const body = { ...d, name: d.name.trim(), scope_id: d.scope === "any" ? null : d.scope_id };
      if (pb) await playbookApi.update(pb.id, pb.version, body); else await playbookApi.create(body);
      onDone(pb ? "Playbook saved." : "Playbook created.");
    } catch (e) { setErr(errMsg(e)); }
    setSaving(false);
  };
  const full = d.rules.length >= data.max_rules;
  return (
    <>
      <label htmlFor="pb-name" style={{ display: "grid", gap: 4, fontSize: 12, color: "var(--muted)" }}>Name
        <input id="pb-name" value={d.name} maxLength={40} autoComplete="off" onChange={(e) => set({ name: e.target.value })} placeholder="For example: Chase mode" style={field} />
      </label>
      <div style={{ display: "grid", gap: 6 }}>
        <div className="lbl">Use it for</div>
        <SegC label="Use it for" items={SCOPES} value={d.scope} onChange={(v) => set({ scope: v, scope_id: null })} />
        {d.scope !== "any" && (scopeOpts.length
          ? <Select id="pb-scope" label={d.scope === "league" ? "League" : "Opponent"} value={d.scope_id ?? ""} onChange={(v) => set({ scope_id: v || null })}>
              <option value="">Choose…</option>
              {scopeOpts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </Select>
          : <div style={{ fontSize: 13, color: "var(--muted)" }}>{d.scope === "league" ? "Join a league first." : "Clubs appear here once you share a league with them."}</div>)}
        {pb?.is_default && d.scope !== "any" && <div style={{ fontSize: 12, color: "var(--muted)" }}>This is your default. Make another playbook the default before limiting this one.</div>}
      </div>
      <section aria-label="Instructions" style={{ display: "grid", gap: 8 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="lbl">Instructions, first match wins for each choice</div>
          <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{d.rules.length} of {data.max_rules}</span>
        </div>
        {d.rules.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No instructions yet. Without any, the match engine decides as before.</div>}
        {d.rules.length > 0 && (
          <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
            {d.rules.map((r, i) => (
              <li key={`${i}-${r.when}-${r.do}`} className="raise" style={{ padding: "8px 10px", display: "grid", gap: 6 }}>
                <div className="row" style={{ gap: 10, alignItems: "flex-start" }}>
                  <span className="num serif" style={{ fontSize: 18, fontWeight: 800, color: "#8FB0FF", minWidth: 20 }}>{i + 1}</span>
                  <div style={{ flex: 1, fontSize: 14 }}>
                    <div style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: 0.5 }}>{sideLabel(sideOf(r.when))}</div>
                    <div>When <b>{situation(r.when, r.at).toLowerCase()}</b></div>
                    <div>{response(r.do, r.at)}</div>
                  </div>
                </div>
                <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                  <button className="btn s" type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move instruction ${i + 1} up`} style={{ minHeight: 44, minWidth: 44 }}>↑</button>
                  <button className="btn s" type="button" disabled={i === d.rules.length - 1} onClick={() => move(i, 1)} aria-label={`Move instruction ${i + 1} down`} style={{ minHeight: 44, minWidth: 44 }}>↓</button>
                  <button className="btn s" type="button" onClick={() => set({ rules: d.rules.filter((_, k) => k !== i) })} aria-label={`Remove instruction ${i + 1}`} style={{ minHeight: 44 }}>Remove</button>
                </div>
              </li>
            ))}
          </ol>
        )}
        {full ? <div style={{ fontSize: 12, color: "var(--muted)" }}>A playbook can have up to {data.max_rules} instructions.</div>
          : <RuleAdder triggers={data.triggers} disabled={full} onAdd={(r) => set({ rules: [...d.rules, r] })} />}
      </section>
      {err && <div role="alert" className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: "var(--err)" }}>{err}</div>}
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="s" flex={1} label="Cancel" disabled={saving} onClick={() => onDone("")}>Cancel</Btn>
        <Btn flex={1.3} label="Save playbook" disabled={saving || !d.name.trim() || (d.scope !== "any" && !d.scope_id)} onClick={save}>{saving ? "Saving…" : "Save playbook"}</Btn>
      </div>
    </>
  );
}

export function ServerPlaybooks() {
  const [data, setData] = useState<Playbooks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Playbook | "new" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const load = () => playbookApi.list().then((d) => { setData(d); setError(null); }).catch((e) => setError(errMsg(e)));
  useEffect(() => { void load(); api.me().then((m) => setMe(m.club?.id ?? null)).catch(() => {}); }, []);
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg(null); setConfirm(null);
    try { await fn(); await load(); setMsg({ ok: true, t: ok }); } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setBusy(false);
  };

  if (editing && data) {
    return (
      <Phone active="" noTabs title={editing === "new" ? "New playbook" : "Edit playbook"} sub="When this happens, do that">
        <Editor data={data} pb={editing === "new" ? null : editing} me={me} onDone={(t) => { setEditing(null); if (t) { setMsg({ ok: true, t }); void load(); } }} />
      </Phone>
    );
  }
  return (
    <Phone active="" noTabs title="Playbooks" sub="Instructions your team follows on its own">
      <BackBtn label="Back" />
      {error && !data && <div className="card" role="alert" style={{ padding: 12, borderColor: "var(--err)", display: "grid", gap: 8 }}><div style={{ fontWeight: 700 }}>Couldn&apos;t load your playbooks.</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{error}</div><button className="btn s" onClick={() => void load()}>Try again</button></div>}
      {!data && !error && <div role="status" style={{ color: "var(--muted)" }}>Loading your playbooks…</div>}
      {data && (<>
        {data.active
          ? <Notice icon="info" tone="info" title="Used in matches" body="In every over you don't decide, including when you're offline, the first instruction that fits makes each choice: batting approach, bowling approach, bowler and Impact. So one over can follow two instructions. A choice you make live always wins. Bowling and Impact rules still apply." />
          : <Notice icon="info" tone="info" title="Saved, not used yet" body="Playbooks are being balance-tested. Build them now; they start working in matches when the feature is switched on." />}
        <div style={{ fontSize: 12, color: "var(--muted)" }}>At kick-off your team takes the playbook for that opponent, else the one for that league, else your default.</div>
        {data.playbooks.length === 0 && (
          <div className="card" style={{ padding: 14, display: "grid", gap: 6, borderStyle: "dashed" }}>
            <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>No playbooks yet</div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>A playbook is a short list like &quot;when 3 wickets fall early, cut risk&quot;. Your first one becomes your default.</div>
          </div>
        )}
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {data.playbooks.map((p) => (
            <li key={p.id} className="raise" style={{ padding: 12, display: "grid", gap: 8 }}>
              <div className="row" style={{ justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                <div style={{ minWidth: 0 }}>
                  <div className="serif" style={{ fontSize: 18, fontWeight: 800, overflowWrap: "anywhere" }}>{p.name}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{scopeText(p)}, <span className="num">{p.rules.length}</span> instruction{p.rules.length === 1 ? "" : "s"}</div>
                </div>
                {p.is_default && <span style={{ fontSize: 12, fontWeight: 800, color: "#8FB0FF", border: "1px solid #3D63F5", borderRadius: 6, padding: "2px 8px", flex: "none" }}>Default</span>}
              </div>
              {p.rules.length > 0 && (
                <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, display: "grid", gap: 2 }}>
                  {p.rules.slice(0, 3).map((r, i) => <li key={i}>{situation(r.when, r.at)}: {response(r.do, r.at).toLowerCase()}</li>)}
                  {p.rules.length > 3 && <li style={{ listStyle: "none", color: "var(--muted)" }}>and {p.rules.length - 3} more</li>}
                </ol>
              )}
              {confirm === p.id ? (
                <div className="row" style={{ gap: 6 }}>
                  <span style={{ flex: 1, fontSize: 13 }}>Delete {p.name}?</span>
                  <Btn kind="s" label="Keep it" disabled={busy} onClick={() => setConfirm(null)}>Keep</Btn>
                  <Btn kind="p" label={`Delete ${p.name}`} disabled={busy} onClick={() => act(() => playbookApi.remove(p.id), "Playbook deleted.")}>Delete</Btn>
                </div>
              ) : (
                <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                  <Btn kind="s" label={`Edit ${p.name}`} disabled={busy} onClick={() => { setMsg(null); setEditing(p); }}>Edit</Btn>
                  <Btn kind="s" label={`Duplicate ${p.name}`} disabled={busy || data.playbooks.length >= data.max_playbooks} onClick={() => act(() => playbookApi.duplicate(p.id), "Copy made.")}>Duplicate</Btn>
                  {!p.is_default && p.scope === "any" && <Btn kind="s" label={`Make ${p.name} the default`} disabled={busy} onClick={() => act(() => playbookApi.makeDefault(p.id), `${p.name} is now your default.`)}>Make default</Btn>}
                  <Btn kind="g" label={`Delete ${p.name}`} disabled={busy} onClick={() => setConfirm(p.id)}>Delete</Btn>
                </div>
              )}
            </li>
          ))}
        </ul>
        {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
        <Btn label="New playbook" disabled={busy || data.playbooks.length >= data.max_playbooks} onClick={() => { setMsg(null); setEditing("new"); }}>New playbook</Btn>
        {data.playbooks.length >= data.max_playbooks && <div style={{ fontSize: 12, color: "var(--muted)" }}>You can keep up to {data.max_playbooks} playbooks.</div>}
      </>)}
    </Phone>
  );
}
