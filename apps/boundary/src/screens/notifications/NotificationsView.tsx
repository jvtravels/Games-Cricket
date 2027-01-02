import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Phone, sectionHeading } from "../../ui/kit";
import { Ico } from "../../ui/art";
import { State, lakh } from "../server/market/shared";
import { Switch } from "../extra/parts";
import { PREF_ROWS, byDay, collapse, countdown, iconFor, labelFor, split, targetFor, type Filter, type Note, type Prefs } from "./model";
import { back } from "../../nav";
import { TabNav } from "../../ui/TabNav";

export type ViewProps = {
  items: Note[] | null; lastRead: number; unread: number; prefs: Prefs | null;
  loading?: boolean; error?: string | null; prefError?: string | null; offline?: boolean;
  onOpen: (dest: string) => void; onMarkAll: () => void; onPref: (k: keyof Prefs, v: boolean) => void;
  onRetry?: () => void; onBack?: () => void;
};

// Remembered for the session, so coming back from a notification destination keeps the tab.
let lastFilter: Filter = "all";
const COBALT_TEXT = "#08D5EC"; // tab cyan; name kept to limit the diff
const SILVER = "#C9D6E2";
/** Time-critical kinds get an amber tag, like the reference; everything else keeps cobalt text. */
const URGENT = new Set(["Outbid", "Ending soon", "Match soon", "Line-up"]);
const Divider = ({ inset }: { inset: number }) => <span aria-hidden style={{ width: 1, alignSelf: "stretch", margin: `${inset}px 0`, background: "rgba(109,155,181,.55)", flexShrink: 0 }} />;

function detail(note: Note) {
  const d = note.data;
  const price = typeof d.price_lakh === "number" ? ` Price\u00a0${lakh(d.price_lakh).replace(/ /g, "\u00a0")}.` : "";
  const fee = typeof d.fee_lakh === "number" && d.fee_lakh > 0 ? ` Fee\u00a0${lakh(d.fee_lakh).replace(/ /g, "\u00a0")}.` : "";
  const reward = typeof d.reward_lakh === "number" && d.reward_lakh > 0 ? ` Reward\u00a0${lakh(d.reward_lakh).replace(/ /g, "\u00a0")}.` : "";
  return `${note.body}${price}${fee}${reward}`;
}

const Chevron = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ color: SILVER, flexShrink: 0 }}><path d="M9 5l7 7-7 7" /></svg>;

/** One notification card. Attention cards and list cards share this layout: icon, divider, tag, title, body, chevron. */
function NoteCard({ note, count = 1, unread, onOpen }: { note: Note; count?: number; unread: boolean; onOpen: (d: string) => void }) {
  const to = targetFor(note);
  const label = labelFor(note.kind);
  const clock = note.kind === "bid.outbid" || note.kind === "auction.ending" ? { iso: note.data.end_at, done: "Ended" } : note.kind === "fixture.reminder" ? { iso: note.data.starts_at, done: "Started" } : null;
  const spoken = [unread ? "New" : "", label, note.title, detail(note), clock ? countdown(clock.iso, Date.now(), clock.done) ?? "" : "", to?.label ?? ""].filter(Boolean).join(". ");
  const inner: ReactNode = (
    <>
      <span aria-hidden style={{ width: 56, alignSelf: "stretch", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: SILVER }}>
        <Ico n={iconFor(note.kind)} size={28} />
      </span>
      <Divider inset={14} />
      <span style={{ display: "grid", gap: 3, flex: 1, minWidth: 0, padding: "16px 0" }}>
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 7 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="lbl" style={{ color: URGENT.has(label) ? "var(--bail)" : COBALT_TEXT, fontSize: 13, letterSpacing: 1, textTransform: "uppercase", whiteSpace: "nowrap" }}>{label}</span>
          </span>
          {clock && <span style={{ marginRight: to ? -36 : 0 }}><Left iso={clock.iso} done={clock.done} /></span>}
        </span>
        <b className="serif" style={{ fontSize: 18, lineHeight: 1.15, color: unread ? "var(--ink)" : "#B9C2D9", display: "flex", alignItems: "center", flexWrap: "wrap" }}><span>{note.title}</span>{count > 1 && <span className="num" style={{ marginLeft: 6, color: "var(--muted)" }}>×{count}</span>}{unread && <span aria-hidden style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: "var(--ball)", marginLeft: 8, flexShrink: 0 }} />}</b>
        <span style={{ fontSize: 14, lineHeight: 1.35, textWrap: "pretty" } as CSSProperties}>{detail(note)}</span>
      </span>
      {to && <Chevron />}
    </>
  );
  const st = { display: "flex", alignItems: "center", gap: 16, padding: "0 16px 0 0", minHeight: 72, width: "100%", boxSizing: "border-box" } as const;
  return to
    ? <button type="button" className="raise" aria-label={spoken} onClick={() => onOpen(to.dest)} style={{ ...st, appearance: "none", font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer" }}>{inner}</button>
    : <div className="raise" style={st}>{inner}</div>;
}

/** Ticks once a second, so the player sees the auction clock move. The server decides when it really closes. */
function Left({ iso, done }: { iso: unknown; done: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const text = countdown(iso, now, done);
  const over = text === done;
  if (!text) return null;
  // Live clock uses the shared countdown text style; the finished state stays plain and muted.
  return over
    ? <span className="num" style={{ color: "var(--muted)", fontSize: 13, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", whiteSpace: "nowrap" }}>{text}</span>
    : <span className="boundary-timer" style={{ "--timer-size": "15px", textTransform: "uppercase" } as CSSProperties}>{text}</span>;
}

function Head({ label, count, onMarkAll }: { label: string; count?: number; onMarkAll?: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <h2 className="serif" style={{ margin: 0, fontSize: 17, lineHeight: 1, whiteSpace: "nowrap", ...sectionHeading }}>{label}{count ? ` (${count})` : ""}</h2>
      {onMarkAll && <button type="button" onClick={onMarkAll} style={{ all: "unset", cursor: "pointer", padding: "12px 0", margin: "-12px 0", display: "flex", alignItems: "center", color: "#08D5EC", fontSize: 13, lineHeight: 1, fontWeight: 600 }}>Mark all read</button>}
    </div>
  );
}

const Gear = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export function NotificationsView(p: ViewProps) {
  const [filter, setFilter] = useState<Filter>(lastFilter);
  const [settings, setSettings] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);
  const s = p.items ? split(p.items, p.lastRead, now) : null;
  const needs = s?.needs ?? [];
  const rest = s ? [...s.news, ...s.earlier].sort((a, b) => b.seq - a.seq) : [];
  const shown = filter === "unread" ? rest.filter((n) => n.seq > p.lastRead) : filter === "needs" ? [] : rest;
  const days = byDay(collapse(shown));
  const empty = p.items && p.items.length === 0;
  const nothingHere = p.items && !empty && needs.length === 0 && days.length === 0;
  const tabs = [
    { key: "all" as Filter, label: "All" },
    { key: "unread" as Filter, label: "Unread", count: p.unread },
    { key: "needs" as Filter, label: "Action", count: needs.length },
  ];
  const pick = (k: Filter) => { lastFilter = k; setFilter(k); };
  return (
    <Phone active="" noTabs bare>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button type="button" aria-label="Back" onClick={p.onBack ?? back} style={{ all: "unset", marginLeft: -7, cursor: "pointer", boxSizing: "border-box", width: 40, minWidth: 40, height: 40, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
        </button>
        <h1 className="serif" style={{ flex: 1, margin: 0, fontSize: 28, ...sectionHeading }}>Notifications</h1>
        <button type="button" aria-label="Notification settings" aria-expanded={settings} onClick={() => setSettings((v) => !v)} style={{ all: "unset", marginRight: -8, cursor: "pointer", boxSizing: "border-box", width: 40, minWidth: 40, height: 40, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: settings ? COBALT_TEXT : "var(--ink)" }}><Gear /></button>
      </div>
      {settings && (
        <section aria-label="What you hear about" className="raise" style={{ padding: 12, display: "grid", gap: 8 }}>
          {p.unread > 0 && <button type="button" className="btn g" onClick={p.onMarkAll} style={{ minHeight: 44, justifySelf: "start" }}>Mark all as read</button>}
          <div className="lbl">What you hear about</div>
          {p.prefs
            ? PREF_ROWS.map((r) => <Switch key={r.key} label={r.label} hint={r.hint} on={p.prefs![r.key]} set={(v) => p.onPref(r.key, v)} />)
            : <div style={{ fontSize: 13, color: "var(--muted)" }}>Settings load with your notifications.</div>}
          {p.prefError && <div role="alert" style={{ fontSize: 13, color: "var(--err)" }}>{p.prefError}</div>}
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Auction, trade and league alerts are always shown.</div>
        </section>
      )}
      <TabNav label="Filter notifications" tabs={tabs} value={filter} onChange={pick} />
      {p.offline && <State tone="warn" icon="lock" label="Read only" title="You are offline">Showing what was last loaded. Updates and settings need a connection.</State>}
      {p.loading && !p.items && <State icon="clock" label="Loading" title="Loading your notifications" />}
      {p.error && <State tone="err" icon="lock" label="Not loaded" title={p.error}>{p.onRetry && <button type="button" className="btn s" onClick={p.onRetry} style={{ minHeight: 48 }}>Try again</button>}</State>}
      {empty && <State icon="bell" label="Nothing yet" title="You are all caught up">Outbid alerts, trade offers, match results and league news appear here.</State>}
      {nothingHere && <State icon="check" label={filter === "needs" ? "No action needed" : "Nothing unread"} title="You are all caught up" />}
      {needs.length > 0 ? (
        <section aria-label="Needs you" style={{ display: "grid", gap: 10, marginTop: 4 }}>
          <Head label="Requires attention" count={needs.length} onMarkAll={p.unread > 0 ? p.onMarkAll : undefined} />
          {needs.map((n) => <NoteCard key={n.seq} note={n} unread onOpen={p.onOpen} />)}
        </section>
      ) : null}
      {days.map((g, i) => (
        <section key={g.label} aria-label={g.label} style={{ display: "grid", gap: 10, marginTop: 4 }}>
          <Head label={g.label} onMarkAll={i === 0 && needs.length === 0 && p.unread > 0 ? p.onMarkAll : undefined} />
          {g.lines.map((l) => <NoteCard key={l.note.seq} note={l.note} count={l.count} unread={l.note.seq > p.lastRead} onOpen={p.onOpen} />)}
        </section>
      ))}
      {p.items && p.items.length >= 50 && <div style={{ fontSize: 12, color: "var(--muted)" }}>Showing the latest 50.</div>}
    </Phone>
  );
}
