import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { router } from "expo-router";
import { ApiError } from "../../api/client";
import {
  staffAccess, staffAdsAction, staffAdsOverview, staffModAction, staffModClubs, staffModLeagues, staffOverview, staffResolveReport, staffSupportReports,
  type AdsOverview, type ModActionBody, type ModClubHit, type ModLeagueHit, type StaffOverview, type StaffSupportList, type StaffSupportReport,
} from "../../api/staff";
import { confirmStaffCode, staffFactor, startStaffSetup, type StaffSetup } from "../../auth";

// Screen 50, /staff/operations (docs/SCREEN_MATRIX.md). Reached only by typing the address: nothing in the
// app links here. The server decides access (flag, staff role, MFA) and audits every read; this page only
// shows what it is given. No remedies and no currency edits: those need their own ADR. The writes are
// marking a support report (screen 48) resolved and, for moderators while the `moderation` flag is on,
// renaming a club or league, unlisting a league and suspending an account. Moderators can also stop an account
// earning from bonus videos (ad integrity, adint-v1) whatever the flags. The server audits each one.
const C = { ink: "#0B0C12", panel: "#14161F", text: "#F2F4FA", muted: "#A3A8B8", cobalt: "#3D63F5", cobaltT: "#8FB0FF", seam: "#2A2D3A" };
const num = { fontVariantNumeric: "tabular-nums" as const };
const head = { fontFamily: "'Barlow Condensed', system-ui, sans-serif", fontWeight: 800, letterSpacing: 0.2 };
const STALE_BEAT_S = 120;

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  // Coral is for live state only (Floodlight), so a warning is a word, not a colour.
  return (
    <div style={{ background: C.panel, borderRadius: 6, padding: "12px 14px", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}>
      <div style={{ fontSize: 13, color: C.muted }}>{label}</div>
      <div style={{ ...head, ...num, fontSize: 30 }}>{value}</div>
      {warn && <div style={{ fontSize: 13, fontWeight: 700 }}>Needs a look</div>}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section aria-label={title} style={{ display: "grid", gap: 8 }}>
    <h2 style={{ ...head, fontSize: 18, margin: 0, paddingBottom: 6, borderBottom: `1px dashed ${C.seam}` }}>{title}</h2>
    {children}
  </section>
);

const CATEGORY: Record<string, string> = { bug: "Bug", player_conduct: "Player conduct", account: "Account", payment_question: "Coins or rewards", offensive_name: "Offensive name", other: "Other" };
const btn = { minHeight: 44, padding: "0 18px", borderRadius: 6, border: 0, background: C.cobalt, color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer" } as const;

// Open support reports, oldest first. Message bodies are shown as text (never HTML) and never logged.
type ModTarget = { kind: "clubs" | "leagues"; q: string; reportId: string; about: string };

function SupportReports({ onModerate }: { onModerate?: (t: ModTarget) => void }) {
  const [list, setList] = useState<StaffSupportList | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    staffSupportReports().then(
      (d) => { if (live) { setList(d); setErr(null); } },
      (e: unknown) => { if (live) setErr(e instanceof ApiError ? e.message : "Something went wrong."); });
    return () => { live = false; };
  }, [round]);
  const resolve = async (id: string) => {
    setBusy(id); setErr(null);
    try {
      await staffResolveReport(id);
      setList((l) => (l ? { items: l.items.filter((r) => r.id !== id), open_total: Math.max(0, l.open_total - 1) } : l));
    } catch (e) { setErr(e instanceof ApiError ? e.message : "Something went wrong."); }
    finally { setBusy(null); }
  };
  return (
    <Section title="Support reports">
      {!list && !err && <div role="status" style={{ color: C.muted }}>Loading</div>}
      {err && <div role="alert" style={{ background: C.panel, borderRadius: 6, padding: 12 }}>
        <p style={{ margin: 0, fontSize: 15 }}>{err}</p>
        <button type="button" onClick={() => setRound((n) => n + 1)} style={{ ...btn, marginTop: 8 }}>Try again</button>
      </div>}
      {list && <p style={{ margin: 0, fontSize: 14, color: C.muted, ...num }}>{list.open_total === 0 ? "No open reports." : `${list.open_total.toLocaleString("en-IN")} open${list.open_total > list.items.length ? `, showing the oldest ${list.items.length}` : ""}.`}</p>}
      {list && list.items.length > 0 && <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {list.items.map((r) => (
          <li key={r.id} style={{ background: C.panel, borderRadius: 6, padding: 12, display: "grid", gap: 6, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 14 }}>
              <strong>{CATEGORY[r.category] ?? r.category}</strong>
              <span style={{ color: C.muted, ...num }}>{new Date(r.created_at).toLocaleString()}</span>
            </div>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.message}</p>
            <div style={{ fontSize: 13, color: C.muted, overflowWrap: "anywhere" }}>
              {r.club_name ? `Club ${r.club_name}` : "No club"} · account <code>{r.account_id}</code>
              {r.subject_club_id && <> · about club {r.subject_club_name ? <strong style={{ color: C.text }}>{r.subject_club_name}</strong> : <code>{r.subject_club_id}</code>}</>}
              {r.subject_league_id && <> · about league {r.subject_league_name ? <strong style={{ color: C.text }}>{r.subject_league_name}</strong> : <code>{r.subject_league_id}</code>}</>}
              {r.fixture_id && <> · match <code>{r.fixture_id}</code></>}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {onModerate && subjectOf(r) && <button type="button" onClick={() => onModerate(subjectOf(r)!)}
                aria-label={`Moderate ${subjectOf(r)!.about}`}
                style={{ ...btn, background: "transparent", color: C.cobaltT, border: `1px solid ${C.seam}` }}>Moderate</button>}
              <button type="button" onClick={() => void resolve(r.id)} disabled={busy !== null} aria-label={`Resolve ${CATEGORY[r.category] ?? r.category} report from ${new Date(r.created_at).toLocaleString()}`}
              style={{ ...btn, opacity: busy !== null ? 0.6 : 1, cursor: busy !== null ? "default" : "pointer" }}>{busy === r.id ? "Resolving" : "Resolve"}</button>
            </div>
          </li>
        ))}
      </ul>}
      {list && <button type="button" onClick={() => setRound((n) => n + 1)} style={{ ...btn, background: "transparent", color: C.cobaltT, border: `1px solid ${C.seam}`, justifySelf: "start" }}>Refresh reports</button>}
    </Section>
  );
}

function subjectOf(r: StaffSupportReport): ModTarget | null {
  if (r.subject_league_id && r.subject_league_name) return { kind: "leagues", q: r.subject_league_name, reportId: r.id, about: `league ${r.subject_league_name}` };
  if (r.subject_club_id && r.subject_club_name) return { kind: "clubs", q: r.subject_club_name, reportId: r.id, about: `club ${r.subject_club_name}` };
  return null;
}

const field = { minHeight: 44, padding: "0 12px", borderRadius: 6, border: `1px solid ${C.seam}`, background: C.ink, color: C.text, fontSize: 15 } as const;
const ghost = { ...btn, background: "transparent", color: C.cobaltT, border: `1px solid ${C.seam}` } as const;
const STATUS: Record<string, string> = { active: "Active", onboarding: "Setting up", suspended: "Suspended", deleting: "Being deleted", deleted: "Deleted" };

// Moderation (moderators only; the server refuses everyone else with a plain message). Every action needs a
// written reason and is recorded for good. Renames count as strikes; suspension needs 3 in 90 days or a
// severe case. A report picked with "Moderate" is resolved by the same action.
function Moderation({ role, link, clearLink }: { role: string; link: ModTarget | null; clearLink: () => void }) {
  const [kind, setKind] = useState<"clubs" | "leagues">("clubs");
  const [q, setQ] = useState("");
  const [clubs, setClubs] = useState<ModClubHit[] | null>(null);
  const [leagues, setLeagues] = useState<ModLeagueHit[] | null>(null);
  const [reason, setReason] = useState("");
  const [severe, setSevere] = useState(false);
  const [reportId, setReportId] = useState("");
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // A retried click (same action, same reason) reuses its key, so the server replays instead of acting twice.
  const keys = useRef(new Map<string, string>());

  const search = async (k: "clubs" | "leagues", text: string) => {
    const t = text.trim();
    if (t.length < 2) { setErr("Type at least 2 letters to search."); return; }
    setBusy(true); setErr(null);
    try {
      if (k === "clubs") { setClubs((await staffModClubs(t.slice(0, 40))).items); setLeagues(null); }
      else { setLeagues((await staffModLeagues(t.slice(0, 40))).items); setClubs(null); }
    } catch (e) { setErr(e instanceof ApiError ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  };

  useEffect(() => {
    if (!link) return;
    let live = true;
    Promise.resolve().then(() => {
      if (!live) return;
      setKind(link.kind); setQ(link.q); setReportId(link.reportId); setAbout(link.about); setDone(null);
      void search(link.kind, link.q);
      clearLink();
    });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);

  const reasonOk = reason.trim().length >= 5;
  const act = async (path: string, label: string, needsSevere = false) => {
    if (!reasonOk) { setErr("Write a reason of at least 5 characters first."); return; }
    if (Platform.OS === "web" && !window.confirm(`${label}?\n\nReason: ${reason.trim()}`)) return;
    const body: ModActionBody = { reason: reason.trim() };
    if (reportId) body.report_id = reportId;
    if (needsSevere) body.severe = severe;
    const sig = JSON.stringify([path, body]);
    const key = keys.current.get(sig) ?? (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
    keys.current.set(sig, key);
    setBusy(true); setErr(null); setDone(null);
    try {
      const a = await staffModAction(path, body, key);
      keys.current.delete(sig);
      setDone(`${label}: done.${a.new_value && a.kind.endsWith("rename") ? ` New name ${a.new_value}.` : ""}${a.strike ? " Counted as a strike." : ""}${a.report_id ? " Report resolved." : ""}`);
      setReason(""); setSevere(false); setReportId(""); setAbout("");
      await search(kind, q);
    } catch (e) { setErr(e instanceof ApiError ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  };

  if (role !== "moderator") return (
    <Section title="Moderation">
      <p style={{ margin: 0, fontSize: 15, color: C.muted }}>Moderator role needed. Ask the owner to grant it from the server command line.</p>
    </Section>
  );

  const owner = (account: string | null, status: string | null, strikes: number, name: string) => account && (
    <>
      <span style={{ fontSize: 13, color: C.muted, ...num }}>Owner {STATUS[status ?? ""] ?? status ?? "unknown"} · {strikes} {strikes === 1 ? "strike" : "strikes"} in 90 days</span>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {status === "suspended"
          ? <button type="button" disabled={busy} onClick={() => void act(`/accounts/${account}/unsuspend`, `Unsuspend the owner of ${name}`)} style={ghost}>Unsuspend owner</button>
          : <button type="button" disabled={busy} onClick={() => void act(`/accounts/${account}/suspend`, `Suspend the owner of ${name}`, true)} style={ghost}>Suspend owner</button>}
      </div>
    </>
  );
  const row = { background: C.panel, borderRadius: 6, padding: 12, display: "grid", gap: 6, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" } as const;

  return (
    <Section title="Moderation">
      <p style={{ margin: 0, fontSize: 14, color: C.muted, lineHeight: 1.45 }}>Renames give a neutral name and let the owner choose a new one once. Each rename is a strike. Suspension needs 3 strikes in 90 days, or tick severe for serious abuse. Every action is kept permanently with your reason.</p>
      <div role="group" aria-label="Search for" style={{ display: "flex", gap: 8 }}>
        {(["clubs", "leagues"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
            style={kind === k ? btn : ghost}>{k === "clubs" ? "Clubs" : "Leagues"}</button>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) void search(kind, q); }} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label htmlFor="mod-q" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{kind === "clubs" ? "Club name" : "League name"}</label>
        <input id="mod-q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={40} placeholder={kind === "clubs" ? "Club name" : "League name"} style={{ ...field, flex: "1 1 200px" }} />
        <button type="submit" disabled={busy} style={{ ...btn, opacity: busy ? 0.6 : 1 }}>Search</button>
      </form>
      <label htmlFor="mod-reason" style={{ fontSize: 15, fontWeight: 600 }}>Reason (required, kept permanently)</label>
      <textarea id="mod-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={2}
        style={{ ...field, padding: 10, fontFamily: "inherit", resize: "vertical" }} />
      <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, fontSize: 15 }}>
        <input type="checkbox" checked={severe} onChange={(e) => setSevere(e.target.checked)} style={{ width: 22, height: 22 }} />
        Severe case (suspend without 3 strikes)
      </label>
      {reportId && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
        <span>Answers the report about {about}. It will be resolved by the action.</span>
        <button type="button" onClick={() => { setReportId(""); setAbout(""); }} aria-label="Don't link the report" style={ghost}>Unlink</button>
      </div>}
      {err && <p role="alert" style={{ margin: 0, fontSize: 15 }}>{err}</p>}
      {done && <p role="status" style={{ margin: 0, fontSize: 15, color: C.cobaltT }}>{done}</p>}
      {clubs && (clubs.length === 0 ? <p style={{ margin: 0, color: C.muted }}>No clubs match.</p> : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>{clubs.map((c) => (
          <li key={c.id} style={row}>
            <strong style={{ fontSize: 16, overflowWrap: "anywhere" }}>{c.name}</strong>
            <span style={{ fontSize: 13, color: C.muted }}>{c.city}{c.rename_allowed ? " · owner may choose a new name" : ""}{c.account_id ? "" : " · no owner"}</span>
            <div><button type="button" disabled={busy} onClick={() => void act(`/clubs/${c.id}/rename`, `Rename club ${c.name}`)} style={btn}>Rename to neutral name</button></div>
            {owner(c.account_id, c.account_status, c.strikes, c.name)}
          </li>))}
        </ul>))}
      {leagues && (leagues.length === 0 ? <p style={{ margin: 0, color: C.muted }}>No leagues match.</p> : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>{leagues.map((l) => (
          <li key={l.id} style={row}>
            <strong style={{ fontSize: 16, overflowWrap: "anywhere" }}>{l.name}</strong>
            <span style={{ fontSize: 13, color: C.muted }}>{l.visibility === "public" ? "Public" : "Private"} · run by {l.commissioner_club_name}</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" disabled={busy} onClick={() => void act(`/leagues/${l.id}/rename`, `Rename league ${l.name}`)} style={btn}>Rename to neutral name</button>
              {l.visibility === "public" && <button type="button" disabled={busy} onClick={() => void act(`/leagues/${l.id}/unlist`, `Make league ${l.name} private`)} style={ghost}>Remove from public list</button>}
            </div>
            {owner(l.commissioner_account_id, l.account_status, l.strikes, l.name)}
          </li>))}
        </ul>))}
    </Section>
  );
}

function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: C.ink, color: C.text, textAlign: "center", fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ maxWidth: 360 }}>
        <h1 style={{ fontSize: 28, margin: "0 0 8px", fontWeight: 800 }}>Page not found</h1>
        <p style={{ fontSize: 15, opacity: 0.8, margin: "0 0 20px" }}>That link does not lead anywhere in Boundary.</p>
        <button type="button" onClick={() => router.replace("/home" as never)} style={{ minHeight: 48, padding: "0 24px", borderRadius: 6, border: 0, background: C.cobalt, color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>Back to Home</button>
      </div>
    </main>
  );
}

// Second sign-in step, shown only to a staff member whose session hasn't done it (the server says so).
// First time: link an authenticator app by QR code or key. After that: just the 6-digit code.
function SecondStep({ onDone }: { onDone: () => void }) {
  const [factor, setFactor] = useState<string | null | undefined>(undefined);
  const [setup, setSetup] = useState<StaffSetup | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; staffFactor().then((f) => { if (live) setFactor(f); }, () => { if (live) setFactor(null); }); return () => { live = false; }; }, []);
  const begin = async () => {
    setBusy(true); setErr(null);
    const r = await startStaffSetup();
    setBusy(false);
    if (r.ok) setSetup(r.setup); else setErr(r.error);
  };
  const id = setup?.factorId ?? factor ?? null;
  const confirm = async () => {
    if (!id) return;
    setBusy(true); setErr(null);
    const r = await confirmStaffCode(id, code);
    setBusy(false);
    if (r.ok) onDone(); else { setErr(r.error); setCode(""); }
  };
  const ready = /^\d{6}$/.test(code.trim());
  const codeForm = id && (
    <form onSubmit={(e) => { e.preventDefault(); if (ready && !busy) void confirm(); }} style={{ display: "grid", gap: 8 }}>
      <label htmlFor="staff-code" style={{ fontSize: 15, fontWeight: 600 }}>6-digit code from your authenticator app</label>
      <input id="staff-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus
        aria-describedby={err ? "staff-code-err" : undefined}
        style={{ minHeight: 48, padding: "0 12px", borderRadius: 6, border: `1px solid ${C.seam}`, background: C.ink, color: C.text, fontSize: 24, letterSpacing: 6, ...num, maxWidth: 220 }} />
      {err && <p id="staff-code-err" role="alert" style={{ margin: 0, fontSize: 15 }}>{err}</p>}
      <button type="submit" disabled={!ready || busy} style={{ ...btn, justifySelf: "start", opacity: !ready || busy ? 0.6 : 1, cursor: !ready || busy ? "default" : "pointer" }}>{busy ? "Checking" : "Confirm"}</button>
    </form>
  );
  return (
    <main style={{ minHeight: "100vh", background: C.ink, color: C.text, fontFamily: "Inter, system-ui, sans-serif", padding: "24px 16px" }}>
      <div style={{ maxWidth: 480, margin: "0 auto", display: "grid", gap: 16 }}>
        <h1 style={{ ...head, fontSize: 32, margin: 0 }}>Second sign-in step</h1>
        <p style={{ margin: 0, fontSize: 15, color: C.muted, lineHeight: 1.45 }}>Staff pages need a code from an authenticator app on your phone, as well as your normal sign-in.</p>
        {factor === undefined && <div role="status" style={{ color: C.muted }}>Loading</div>}
        {factor === null && !setup && (
          <div style={{ background: C.panel, borderRadius: 6, padding: 16, display: "grid", gap: 10, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45 }}>You haven’t linked an authenticator app yet. Any app that shows 6-digit codes works, for example Google Authenticator, Microsoft Authenticator or 1Password.</p>
            {err && <p role="alert" style={{ margin: 0, fontSize: 15 }}>{err}</p>}
            <button type="button" onClick={() => void begin()} disabled={busy} style={{ ...btn, justifySelf: "start", opacity: busy ? 0.6 : 1 }}>{busy ? "Starting" : "Link an authenticator app"}</button>
          </div>
        )}
        {setup && (
          <div style={{ background: C.panel, borderRadius: 6, padding: 16, display: "grid", gap: 12, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45 }}>1. In your authenticator app, add an account and scan this code.</p>
            <img src={setup.qr} alt="QR code to link your authenticator app" width={180} height={180} style={{ background: "#fff", borderRadius: 6, padding: 8 }} />
            <p style={{ margin: 0, fontSize: 14, color: C.muted, lineHeight: 1.45 }}>Can’t scan? Type this key into the app instead:</p>
            <code style={{ fontFamily: "ui-monospace, monospace", fontSize: 15, overflowWrap: "anywhere", userSelect: "all" }}>{setup.secret}</code>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45, paddingTop: 8, borderTop: `1px dashed ${C.seam}` }}>2. Type the 6-digit code the app shows.</p>
            {codeForm}
          </div>
        )}
        {factor && !setup && <div style={{ background: C.panel, borderRadius: 6, padding: 16, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}>{codeForm}</div>}
      </div>
    </main>
  );
}

// The server decides: 404 for anyone who isn't staff (an ordinary not-found page), the second step for staff
// who haven't done it, then the console. The data routes check the second step again on every read.
export default function StaffOperations() {
  const [gate, setGate] = useState<"checking" | "hidden" | "step" | "open" | "error">("checking");
  const [role, setRole] = useState("viewer");
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    staffAccess().then(
      (a) => { if (live) { setRole(a.role); setGate(a.second_step_done ? "open" : "step"); } },
      (e: unknown) => { if (live) setGate(e instanceof ApiError && (e.status === 404 || e.status === 401) ? "hidden" : "error"); });
    return () => { live = false; };
  }, [round]);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const m = document.createElement("meta"); m.name = "robots"; m.content = "noindex, nofollow";
    document.head.appendChild(m);
    return () => { m.remove(); };
  }, []);
  if (gate === "hidden") return <NotFound />;
  if (gate === "step") return <SecondStep onDone={() => { setGate("checking"); setRound((n) => n + 1); }} />;
  if (gate === "open") return <Console role={role} />;
  return (
    <main style={{ minHeight: "100vh", background: C.ink, color: C.text, fontFamily: "Inter, system-ui, sans-serif", padding: "24px 16px" }}>
      {gate === "checking" ? <div role="status" style={{ color: C.muted }}>Loading</div> : (
        <div role="alert" style={{ maxWidth: 480, margin: "0 auto", background: C.panel, borderRadius: 6, padding: 16 }}>
          <p style={{ margin: 0, fontSize: 15 }}>Can’t reach the server.</p>
          <button type="button" onClick={() => { setGate("checking"); setRound((n) => n + 1); }} style={{ ...btn, marginTop: 8 }}>Try again</button>
        </div>
      )}
    </main>
  );
}

const newKey = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

const RISK: Record<string, string> = {
  too_fast: "Callback before the video could end", network_cap: "Network limit", ceiling: "Daily ceiling",
  blocked: "Blocked account", staff_live: "Staff on live ads", txn_reused: "Reused network transaction",
  offer_reused: "Reused offer", cap_hit: "Over the daily cap",
};

// Ad rewards (ad integrity, adint-v1). Totals against the platform ceilings, refused or suspicious activity, and
// the clubs earning most. Networks appear only as a short hash, never an address. Blocking stops an account
// earning from videos; it takes nothing back. Moderators only, reason required.
function AdRewards({ role }: { role: string }) {
  const [d, setD] = useState<AdsOverview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const keys = useRef(new Map<string, string>());
  useEffect(() => {
    let live = true;
    staffAdsOverview().then(
      (x) => { if (live) { setD(x); setErr(null); } },
      (e: unknown) => { if (live) setErr(e instanceof ApiError ? e.message : "Something went wrong."); });
    return () => { live = false; };
  }, [round]);
  const act = async (account: string, name: string, action: "block" | "unblock") => {
    const r = reason.trim();
    if (r.length < 5) { setErr("Write a reason of at least 5 characters first."); return; }
    const label = `${action === "block" ? "Block" : "Unblock"} bonus videos for ${name}`;
    if (Platform.OS === "web" && !window.confirm(`${label}?\n\nReason: ${r}`)) return;
    const sig = JSON.stringify([account, action, r]);
    const key = keys.current.get(sig) ?? newKey();
    keys.current.set(sig, key);
    setBusy(true); setErr(null); setDone(null);
    try {
      await staffAdsAction(account, action, r, key);
      keys.current.delete(sig);
      setDone(`${label}: done.`); setReason(""); setRound((n) => n + 1);
    } catch (e) { setErr(e instanceof ApiError ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  };
  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 } as const;
  const row = { display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderTop: `1px dashed ${C.seam}`, fontSize: 15, flexWrap: "wrap" } as const;
  return (
    <Section title="Ad rewards">
      {!d && !err && <div role="status" style={{ color: C.muted }}>Loading</div>}
      {err && <p role="alert" style={{ margin: 0, fontSize: 15 }}>{err}</p>}
      {done && <p role="status" style={{ margin: 0, fontSize: 15, color: C.cobaltT }}>{done}</p>}
      {d && <>
        <p style={{ margin: 0, fontSize: 14, color: C.muted }}>Policy {d.integrity_version}. {d.mode === "live" ? "Live ads." : "Test ads only."} Last 24 hours.</p>
        <div style={grid}>
          {d.totals.map((t) => (
            <Stat key={t.currency} label={`${t.currency === "coins" ? "Coins" : "Purse"} granted`}
              value={`${t.granted_24h.toLocaleString("en-IN")}${t.ceiling_24h != null ? ` / ${t.ceiling_24h.toLocaleString("en-IN")}` : ""}`}
              warn={t.ceiling_24h != null && t.granted_24h >= t.ceiling_24h * 0.8} />
          ))}
        </div>
        <h3 style={{ ...head, fontSize: 16, margin: "8px 0 0" }}>Refused or suspicious, 24 hours</h3>
        {d.risk_24h.length === 0 ? <p style={{ margin: 0, color: C.muted }}>Nothing recorded.</p> : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {d.risk_24h.map((r) => <li key={r.kind} style={row}><span>{RISK[r.kind] ?? r.kind}</span><span style={num}>{r.count.toLocaleString("en-IN")}</span></li>)}
          </ul>
        )}
        {d.networks.length > 0 && <>
          <h3 style={{ ...head, fontSize: 16, margin: "8px 0 0" }}>Busiest networks, 24 hours</h3>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {d.networks.map((n, i) => <li key={`${n.network}-${i}`} style={row}><code>{n.network ?? "unknown"}</code><span style={num}>{n.clubs} clubs · {n.grants} rewards</span></li>)}
          </ul>
        </>}
        <h3 style={{ ...head, fontSize: 16, margin: "8px 0 0" }}>Clubs earning most, 7 days</h3>
        {role === "moderator" && d.clubs.length > 0 && (
          <label style={{ display: "grid", gap: 4, fontSize: 14 }}>Reason for a block or unblock
            <input value={reason} onChange={(e) => setReason(e.target.value.slice(0, 500))} style={field} />
          </label>
        )}
        {d.clubs.length === 0 ? <p style={{ margin: 0, color: C.muted }}>No rewards in the last 7 days.</p> : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {d.clubs.map((c) => (
              <li key={c.club_id} style={{ ...row, alignItems: "center" }}>
                <span><strong>{c.name}</strong>{c.ads_blocked && <span style={{ color: C.muted }}> · blocked</span>}</span>
                <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={num}>{c.grants_7d} rewards · {c.risk_7d} flags</span>
                  {role === "moderator" && <button type="button" disabled={busy} onClick={() => void act(c.account_id, c.name, c.ads_blocked ? "unblock" : "block")}
                    aria-label={`${c.ads_blocked ? "Unblock" : "Block"} bonus videos for ${c.name}`}
                    style={{ ...ghost, opacity: busy ? 0.6 : 1 }}>{c.ads_blocked ? "Unblock" : "Block"}</button>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {d.recent.length > 0 && <>
          <h3 style={{ ...head, fontSize: 16, margin: "8px 0 0" }}>Recent events</h3>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {d.recent.slice(0, 20).map((e, i) => (
              <li key={`${e.at}-${i}`} style={{ ...row, fontSize: 14 }}>
                <span>{RISK[e.kind] ?? e.kind}{e.network && <> · <code>{e.network}</code></>}</span>
                <span style={{ color: C.muted, ...num }}>{new Date(e.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </>}
        <button type="button" onClick={() => setRound((n) => n + 1)} style={{ ...ghost, justifySelf: "start" }}>Refresh ad rewards</button>
      </>}
    </Section>
  );
}

function Console({ role }: { role: string }) {
  const [link, setLink] = useState<ModTarget | null>(null);
  const [data, setData] = useState<StaffOverview | null>(null);
  const [err, setErr] = useState<{ hidden: boolean; msg: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [at, setAt] = useState<Date | null>(null);

  // Each refresh bumps `round`; state is set only in the promise callbacks, never synchronously in the effect.
  const [round, setRound] = useState(0);
  const load = () => { setLoading(true); setRound((n) => n + 1); };
  useEffect(() => {
    let live = true;
    staffOverview().then(
      (d) => { if (live) { setData(d); setErr(null); setAt(new Date()); setLoading(false); } },
      (e: unknown) => {
        if (!live) return;
        const a = e instanceof ApiError ? e : null;
        setErr({ hidden: a?.status === 404 || a?.status === 401, msg: a?.message ?? "Something went wrong." });
        setData(null); setLoading(false);
      });
    return () => { live = false; };
  }, [round]);
  // Title and heading appear only once the server has granted access, so a denied visitor sees an ordinary
  // not-found page and learns nothing about the console.
  useEffect(() => { if (Platform.OS === "web" && data) document.title = "Operations"; }, [data]);
  if (err?.hidden) return <NotFound />;


  const beat = data?.worker_heartbeat_age_seconds;
  const beatStale = beat == null || beat > STALE_BEAT_S;
  const jobs = data ? Object.entries(data.jobs).sort(([a], [b]) => a.localeCompare(b)) : [];
  const flags = data ? Object.entries(data.flags).sort(([a], [b]) => a.localeCompare(b)) : [];

  return (
    <main style={{ minHeight: "100vh", background: C.ink, color: C.text, fontFamily: "Inter, system-ui, sans-serif", padding: "24px 16px" }}>
      <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 20 }}>
        {data && <header style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h1 style={{ ...head, fontSize: 32, margin: 0 }}>Operations</h1>
            <p style={{ margin: "4px 0 0", fontSize: 14, color: C.muted }}>Read only, except resolving support reports, moderation and blocking bonus videos. Every view and action is recorded in the staff audit log.</p>
          </div>
          <button type="button" onClick={load} disabled={loading} style={{ minHeight: 44, padding: "0 18px", borderRadius: 6, border: 0, background: C.cobalt, color: "#fff", fontWeight: 700, fontSize: 15, cursor: loading ? "default" : "pointer", opacity: loading ? 0.6 : 1 }}>
              {loading ? "Loading" : "Refresh"}
          </button>
        </header>}

        {loading && !data && !err && <div role="status" style={{ color: C.muted }}>Loading</div>}

        {err && (
          <div role="alert" style={{ background: C.panel, borderRadius: 6, padding: 16 }}>
            <div style={{ ...head, fontSize: 22 }}>Could not load</div>
            <p style={{ margin: "6px 0 0", fontSize: 15, color: C.muted }}>{err.msg}</p>
            <button type="button" onClick={load} style={{ marginTop: 12, minHeight: 44, padding: "0 18px", borderRadius: 6, border: 0, background: C.cobalt, color: "#fff", fontWeight: 700, cursor: "pointer" }}>Try again</button>
          </div>
        )}

        {data && (
          <>
            <Section title="Population">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
                <Stat label="Accounts" value={data.accounts.toLocaleString("en-IN")} />
                <Stat label="Clubs" value={data.clubs.toLocaleString("en-IN")} />
                <Stat label="Leagues" value={data.leagues.toLocaleString("en-IN")} />
              </div>
            </Section>

            <Section title="Worker and delivery">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
                <Stat label="Last worker heartbeat" value={beat == null ? "None" : `${beat.toLocaleString("en-IN")} s ago`} warn={beatStale} />
                <Stat label="Outbox not yet sent" value={data.outbox_pending.toLocaleString("en-IN")} />
              </div>
              {beatStale && <p role="alert" style={{ margin: 0, fontSize: 14, color: C.text }}>No heartbeat in the last {STALE_BEAT_S} seconds. Check the worker service.</p>}
            </Section>

            <Section title="Jobs by status">
              {jobs.length === 0 ? <p style={{ margin: 0, color: C.muted }}>No jobs recorded.</p> : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 15 }}>
                  <thead><tr><th scope="col" style={{ textAlign: "left", color: C.muted, fontWeight: 500, padding: "6px 0" }}>Status</th><th scope="col" style={{ textAlign: "right", color: C.muted, fontWeight: 500 }}>Jobs</th></tr></thead>
                  <tbody>{jobs.map(([s, n]) => (
                    <tr key={s} style={{ borderTop: `1px dashed ${C.seam}` }}><td style={{ padding: "8px 0" }}>{s}</td><td style={{ textAlign: "right", ...num }}>{n.toLocaleString("en-IN")}</td></tr>
                  ))}</tbody>
                </table>
              )}
            </Section>

            <Section title="Feature flags">
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {flags.map(([name, on]) => (
                  <li key={name} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderTop: `1px dashed ${C.seam}`, fontSize: 15 }}>
                    <code style={{ fontFamily: "ui-monospace, monospace" }}>{name}</code>
                    <span style={{ fontWeight: 700, color: on ? C.cobaltT : C.muted }}>{on ? "On" : "Off"}</span>
                  </li>
                ))}
              </ul>
              <p style={{ margin: 0, fontSize: 13, color: C.muted }}>Flags change only through a reviewed migration, never from this page.</p>
            </Section>

            <AdRewards role={role} />

            <SupportReports onModerate={data.flags.moderation && role === "moderator" ? (t) => setLink(t) : undefined} />

            {data.flags.moderation && <Moderation role={role} link={link} clearLink={() => setLink(null)} />}

            {at && <p style={{ margin: 0, fontSize: 13, color: C.muted }}>Read at {at.toLocaleTimeString()}.</p>}
          </>
        )}
      </div>
    </main>
  );
}
