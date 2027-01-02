import { useEffect, useState, useSyncExternalStore } from "react";
import { Phone } from "../../../ui/kit";
import { navigate, useParams } from "../../../nav";
import { ApiError, SUPPORT_CATEGORIES, SUPPORT_MESSAGE_MAX, SUPPORT_MESSAGE_MIN, supportApi, type SupportCategory, type SupportReport } from "../../../api/client";
import { BackBtn, State, errMsg, useFetched } from "../market/shared";
import { Btn, Empty } from "../../match/common";
import { FAQ } from "../../extra/Club";

// Screen 48, /support (docs/SCREEN_MATRIX.md). Founder decision 2027-01-01: reports go to the server and are
// read by staff in the staff console; there is no public email address. The server validates and rate-limits
// every report; the checks here are only for speed.
const CATEGORY_LABEL: Record<SupportCategory, string> = {
  bug: "Something is broken",
  player_conduct: "Another manager's conduct",
  offensive_name: "An offensive club or league name",
  account: "My account or sign-in",
  payment_question: "Coins or rewards question",
  other: "Something else",
};
const when = (iso: string) => { const t = Date.parse(iso); return Number.isNaN(t) ? iso : new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
const n = (v: number) => v.toLocaleString("en-IN");

// navigator.onLine is a hint, not proof: a failed send still shows its own error.
const subscribeOnline = (f: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", f); window.addEventListener("offline", f);
  return () => { window.removeEventListener("online", f); window.removeEventListener("offline", f); };
};
const useOnline = () => useSyncExternalStore(subscribeOnline, () => (typeof navigator === "undefined" ? true : navigator.onLine !== false), () => true);

function sendError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429) return "You can send 5 reports an hour and 20 a day. Please try again later.";
    if (e.status === 0) return "Can't reach the server, so the report was not sent. Check your connection and try again.";
    if (e.status === 422 && /request is invalid/i.test(e.message)) return `Write between ${SUPPORT_MESSAGE_MIN} and ${n(SUPPORT_MESSAGE_MAX)} characters.`;
  }
  return errMsg(e);
}

function ReportRow({ r }: { r: SupportReport }) {
  const resolved = r.status === "resolved";
  return (
    <li className="raise" style={{ padding: "10px 12px", display: "grid", gap: 4, listStyle: "none" }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <b style={{ fontSize: 15 }}>{CATEGORY_LABEL[r.category]}</b>
        <span className="chip" style={{ height: "auto", minHeight: 26, ...(resolved ? { color: "var(--muted)" } : { borderColor: "var(--pitch-t)", color: "var(--pitch-t)", fontWeight: 700 }) }}>{resolved ? "Resolved" : "Open, waiting for staff"}</span>
      </div>
      <div style={{ fontSize: 14, lineHeight: 1.4, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.message}</div>
      <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Sent {when(r.created_at)}{resolved && r.resolved_at ? `, resolved ${when(r.resolved_at)}` : ""}</div>
    </li>
  );
}

const isCategory = (v: unknown): v is SupportCategory => typeof v === "string" && (SUPPORT_CATEGORIES as readonly string[]).includes(v);

export function ServerSupport() {
  const online = useOnline();
  // "Report" buttons on a club profile or a league open this screen with the subject filled in.
  const p = useParams<{ cat?: string; club?: string; league?: string; about?: string }>();
  const [subject, setSubject] = useState<{ club?: string; league?: string; about: string } | null>(() =>
    p.club || p.league ? { club: p.club || undefined, league: p.club ? undefined : p.league || undefined, about: (p.about ?? "").slice(0, 60) || (p.club ? "a club" : "a league") } : null);
  const [open, setOpen] = useState<number | null>(null);
  const [cat, setCat] = useState<SupportCategory>(isCategory(p.cat) ? p.cat : "bug");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<SupportReport | null>(null);
  const mine = useFetched(() => supportApi.mine(), []);
  const reload = mine.reload;
  useEffect(() => { if (online) void reload(); }, [online, reload]);

  const len = text.trim().length;
  const tooShort = len < SUPPORT_MESSAGE_MIN;
  const canSend = online && !busy && !tooShort && len <= SUPPORT_MESSAGE_MAX;

  const send = async () => {
    if (!canSend) return;
    setBusy(true); setErr(null); setSent(null);
    try {
      const r = await supportApi.create({ category: cat, message: text.trim(), subject_club_id: subject?.club, subject_league_id: subject?.league });
      setSent(r); setText(""); setSubject(null); void reload();
    } catch (e) { setErr(sendError(e)); }
    finally { setBusy(false); }
  };

  const items = mine.data?.items ?? [];
  return (
    <Phone active="Club" title="Support" sub="Help and reports">
      <BackBtn label="club" onClick={() => navigate("club")} />
      {FAQ.map(([q, a], i) => (
        <button key={q} type="button" className="raise" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} style={{ appearance: "none", font: "inherit", color: "inherit", textAlign: "left", boxSizing: "border-box", width: "100%", cursor: "pointer", padding: 12, display: "grid", gap: 6, minHeight: 48 }}>
          <span style={{ fontWeight: 700 }}>{q}</span>{open === i && <span style={{ fontSize: 13, color: "var(--muted)" }}>{a}</span>}
        </button>
      ))}

      <section aria-labelledby="rep-h" style={{ display: "grid", gap: 10 }}>
        <h2 id="rep-h" className="lbl" style={{ margin: 0 }}>Report a problem</h2>
        {subject && (
          <div className="raise" style={{ padding: "8px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 14, overflowWrap: "anywhere" }}>About {subject.league ? "league" : "club"} <b>{subject.about}</b></span>
            <button type="button" className="btn s" aria-label={`Stop reporting ${subject.about}`} onClick={() => setSubject(null)} style={{ minHeight: 44 }}>Remove</button>
          </div>
        )}
        <div id="rep-cat-l" style={{ fontSize: 13, color: "var(--muted)" }}>What is it about?</div>
        <div role="group" aria-labelledby="rep-cat-l" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {SUPPORT_CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={c === cat} onClick={() => setCat(c)} className="chip"
              style={{ minHeight: 44, height: "auto", padding: "6px 12px", fontSize: 14, cursor: "pointer", textAlign: "left", background: c === cat ? "var(--pitch)" : undefined, borderColor: c === cat ? "var(--pitch)" : undefined, color: c === cat ? "var(--on-pitch)" : undefined }}>
              {c === cat && <span aria-hidden>✓</span>}{CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
        <label htmlFor="rep-msg" style={{ fontSize: 13, color: "var(--muted)" }}>What happened? Include the screen and roughly when.</label>
        <textarea id="rep-msg" value={text} maxLength={SUPPORT_MESSAGE_MAX} rows={5} aria-describedby="rep-count rep-note" aria-invalid={len > 0 && tooShort}
          onChange={(e) => { setText(e.target.value); setErr(null); }}
          style={{ width: "100%", boxSizing: "border-box", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: 10, fontSize: 16, lineHeight: 1.4, fontFamily: "inherit", resize: "vertical" }} />
        <div id="rep-count" className="num" style={{ fontSize: 13, color: "var(--muted)", display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <span>{len > 0 && tooShort ? `${SUPPORT_MESSAGE_MIN - len} more character${SUPPORT_MESSAGE_MIN - len === 1 ? "" : "s"} needed` : `At least ${SUPPORT_MESSAGE_MIN} characters`}</span>
          <span>{n(text.length)} / {n(SUPPORT_MESSAGE_MAX)}</span>
        </div>
        {!online && <State tone="warn" icon="lock" label="Offline" title="Sending needs a connection">You can read your earlier reports below. Your text stays here; send it when you are back online.</State>}
        <Btn label={busy ? "Sending report" : "Send report"} disabled={!canSend} onClick={() => void send()}>{busy ? "Sending…" : "Send report"}</Btn>
        <div id="rep-note" style={{ fontSize: 12, color: "var(--muted)" }}>Reports go to the Boundary team and only you and staff can read them. Do not include passwords or card details. You can send 5 reports an hour and 20 a day.</div>
        {err && <State tone="err" icon="lock" label="Not sent" title={err} />}
        {sent && <State tone="ok" icon="check" label="Sent" title="Report sent">Thanks. It is in the list below as Open until staff look at it. Reference <span className="num">{sent.id.slice(0, 8).toUpperCase()}</span>.</State>}
      </section>

      <section aria-labelledby="mine-h" style={{ display: "grid", gap: 8 }}>
        <h2 id="mine-h" className="lbl" style={{ margin: 0 }}>Your reports</h2>
        {mine.loading && !mine.data && <div role="status" style={{ fontSize: 14, color: "var(--muted)" }}>Loading your reports…</div>}
        {mine.error && !mine.data && <State tone="err" icon="lock" label="Could not load" title={mine.error}><Btn kind="s" label="Try loading your reports again" onClick={() => void reload()}>Try again</Btn></State>}
        {mine.data && items.length === 0 && <Empty title="No reports yet" text="Reports you send appear here with their status." />}
        {items.length > 0 && <ul style={{ margin: 0, padding: 0, display: "grid", gap: 8 }}>{items.map((r) => <ReportRow key={r.id} r={r} />)}</ul>}
      </section>
    </Phone>
  );
}
