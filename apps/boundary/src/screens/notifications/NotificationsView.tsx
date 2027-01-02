import { useState, type ReactNode } from "react";
import { Phone, sectionHeading } from "../../ui/kit";
import { Ico } from "../../ui/art";
import { State, lakh } from "../server/market/shared";
import { Switch } from "../extra/parts";
import { PREF_ROWS, ago, byDay, collapse, ctaFor, iconFor, labelFor, split, startsIn, targetFor, type Filter, type Note, type Prefs } from "./model";
import { back } from "../../nav";

export type ViewProps = {
  items: Note[] | null; lastRead: number; unread: number; prefs: Prefs | null;
  loading?: boolean; error?: string | null; prefError?: string | null; offline?: boolean;
  onOpen: (dest: string) => void; onMarkAll: () => void; onPref: (k: keyof Prefs, v: boolean) => void;
  onRetry?: () => void; onBack?: () => void;
};

const COBALT_TEXT = "#8FB0FF";
const seam = "1px dashed var(--seam, rgba(143,176,255,0.28))";

function detail(note: Note) {
  const d = note.data;
  const price = typeof d.price_lakh === "number" ? ` Price ${lakh(d.price_lakh)}.` : "";
  const fee = typeof d.fee_lakh === "number" && d.fee_lakh > 0 ? ` Fee ${lakh(d.fee_lakh)}.` : "";
  const reward = typeof d.reward_lakh === "number" && d.reward_lakh > 0 ? ` Reward ${lakh(d.reward_lakh)}.` : "";
  const soon = note.kind === "fixture.reminder" ? ` ${startsIn(d.starts_at)}` : "";
  return `${note.body}${price}${fee}${reward}${soon}`;
}

const Dot = ({ on }: { on: boolean }) => <span aria-hidden style={{ width: 8, height: 8, borderRadius: 8, flexShrink: 0, background: on ? "#3D63F5" : "transparent" }} />;
const Chevron = () => <span aria-hidden style={{ color: COBALT_TEXT, fontSize: 22, lineHeight: 1 }}>›</span>;

/** A card for something that needs the player. Only the first unread one carries the cobalt glow. */
function Needs({ note, lead, onOpen }: { note: Note; lead: boolean; onOpen: (d: string) => void }) {
  const to = targetFor(note);
  const inner: ReactNode = (
    <>
      <span aria-hidden style={{ width: 64, alignSelf: "stretch", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRight: seam, color: COBALT_TEXT }}>
        <Ico n={iconFor(note.kind)} size={32} />
      </span>
      <span style={{ display: "grid", gap: 3, flex: 1, minWidth: 0, padding: "12px 0" }}>
        <span className="lbl" style={{ color: COBALT_TEXT, letterSpacing: 1 }}>{labelFor(note.kind)}</span>
        <b className="serif" style={{ fontSize: 19, lineHeight: 1.15 }}>{note.title}</b>
        <span style={{ fontSize: 14 }}>{detail(note)}</span>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 4 }}>
          <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{ago(note.created_at)}</span>
          {to && <span aria-hidden style={{ background: "#3D63F5", color: "#fff", fontWeight: 800, fontSize: 13, borderRadius: 6, padding: "8px 12px", display: "inline-flex", gap: 4 }}>{ctaFor(note.kind)} ›</span>}
        </span>
      </span>
    </>
  );
  const st = { display: "flex", alignItems: "stretch", gap: 12, paddingRight: 12, minHeight: 88, boxShadow: lead ? "0 0 0 1px #3D63F5, 0 0 18px rgba(61,99,245,0.35)" : undefined } as const;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
      <div style={{ width: 16, display: "flex", justifyContent: "center", flexShrink: 0 }}><Dot on /></div>
      {to
        ? <button type="button" className="raise" aria-label={`${note.title}. ${to.label}`} onClick={() => onOpen(to.dest)} style={{ ...st, flex: 1, minWidth: 0, appearance: "none", font: "inherit", color: "inherit", textAlign: "left", boxSizing: "border-box", cursor: "pointer" }}>{inner}</button>
        : <div className="raise" style={{ ...st, flex: 1, minWidth: 0 }}>{inner}</div>}
    </div>
  );
}

/** One row in a day panel. */
function Row({ note, count, fresh, last, onOpen }: { note: Note; count: number; fresh: boolean; last: boolean; onOpen: (d: string) => void }) {
  const to = targetFor(note);
  const inner: ReactNode = (
    <>
      <Dot on={fresh} />
      <span aria-hidden style={{ width: 48, flexShrink: 0, display: "flex", justifyContent: "center", alignSelf: "stretch", alignItems: "center", borderRight: seam, color: COBALT_TEXT }}><Ico n={iconFor(note.kind)} size={24} /></span>
      <span style={{ display: "grid", gap: 2, flex: 1, minWidth: 0, padding: "10px 0" }}>
        <b className="serif" style={{ fontSize: 16, lineHeight: 1.2 }}>{note.title}{count > 1 && <span className="num" style={{ marginLeft: 6, color: "var(--muted)" }}>×{count}</span>}</b>
        <span style={{ fontSize: 13, color: "var(--muted)" }}>{detail(note)}</span>
      </span>
      <span className="num" style={{ fontSize: 12, color: "var(--muted)", flexShrink: 0, alignSelf: "flex-start", paddingTop: 12 }}>{ago(note.created_at)}</span>
      {to && <Chevron />}
    </>
  );
  const st = { display: "flex", alignItems: "center", gap: 10, padding: "0 12px 0 10px", minHeight: 60, borderBottom: last ? "none" : seam, width: "100%", boxSizing: "border-box" } as const;
  return to
    ? <button type="button" aria-label={`${note.title}. ${to.label}`} onClick={() => onOpen(to.dest)} style={{ ...st, appearance: "none", background: "none", border: 0, borderBottom: st.borderBottom, font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer" }}>{inner}</button>
    : <div style={st}>{inner}</div>;
}

function Head({ label, count }: { label: string; count?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <h2 className="serif" style={{ margin: 0, fontSize: 17, whiteSpace: "nowrap", ...sectionHeading }}>{label}{count ? ` (${count})` : ""}</h2>
      <span aria-hidden style={{ flex: 1, borderTop: seam }} />
    </div>
  );
}

const Gear = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" />
  </svg>
);

export function NotificationsView(p: ViewProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [settings, setSettings] = useState(false);
  const s = p.items ? split(p.items, p.lastRead) : null;
  const needs = s?.needs ?? [];
  const rest = s ? [...s.news, ...s.earlier].sort((a, b) => b.seq - a.seq) : [];
  const shown = filter === "unread" ? rest.filter((n) => n.seq > p.lastRead) : filter === "needs" ? [] : rest;
  const days = byDay(collapse(shown));
  const empty = p.items && p.items.length === 0;
  const nothingHere = p.items && !empty && needs.length === 0 && days.length === 0;
  const tabs: { k: Filter; label: string }[] = [
    { k: "all", label: "All" }, { k: "unread", label: p.unread ? `Unread (${p.unread})` : "Unread" }, { k: "needs", label: needs.length ? `Needs you (${needs.length})` : "Needs you" },
  ];
  return (
    <Phone active="" noTabs bare>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button type="button" aria-label="Back" onClick={p.onBack ?? back} style={{ all: "unset", cursor: "pointer", width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
        </button>
        <h1 className="serif" style={{ flex: 1, margin: 0, fontSize: 28, ...sectionHeading }}>Notifications</h1>
        <button type="button" aria-label="Notification settings" aria-expanded={settings} onClick={() => setSettings((v) => !v)} style={{ all: "unset", cursor: "pointer", width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", color: settings ? COBALT_TEXT : "var(--ink)" }}><Gear /></button>
      </div>
      {settings && (
        <section aria-label="What you hear about" className="raise" style={{ padding: 12, display: "grid", gap: 8 }}>
          <div className="lbl">What you hear about</div>
          {p.prefs
            ? PREF_ROWS.map((r) => <Switch key={r.key} label={r.label} hint={r.hint} on={p.prefs![r.key]} set={(v) => p.onPref(r.key, v)} />)
            : <div style={{ fontSize: 13, color: "var(--muted)" }}>Settings load with your notifications.</div>}
          {p.prefError && <div role="alert" style={{ fontSize: 13, color: "var(--err)" }}>{p.prefError}</div>}
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Auction, trade and league alerts are always shown.</div>
        </section>
      )}
      <div role="tablist" aria-label="Filter notifications" style={{ display: "flex", borderBottom: seam }}>
        {tabs.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={filter === t.k} onClick={() => setFilter(t.k)} style={{ all: "unset", cursor: "pointer", flex: 1, textAlign: "center", minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 14, color: filter === t.k ? COBALT_TEXT : "var(--ink)", borderBottom: `3px solid ${filter === t.k ? "#3D63F5" : "transparent"}`, marginBottom: -1 }}>{t.label}</button>
        ))}
      </div>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 13, color: "var(--muted)" }}>{p.items ? (p.unread ? `${p.unread} new` : "All caught up") : ""}</span>
        {p.unread > 0 && <button type="button" className="btn g" onClick={p.onMarkAll} style={{ minHeight: 44 }}>Mark all as read</button>}
      </div>
      {p.offline && <State tone="warn" icon="lock" label="Read only" title="You are offline">Showing what was last loaded. Updates and settings need a connection.</State>}
      {p.loading && !p.items && <State icon="clock" label="Loading" title="Loading your notifications" />}
      {p.error && <State tone="err" icon="lock" label="Not loaded" title={p.error}>{p.onRetry && <button type="button" className="btn s" onClick={p.onRetry} style={{ minHeight: 48 }}>Try again</button>}</State>}
      {empty && <State icon="bell" label="Nothing yet" title="You are all caught up">Outbid alerts, trade offers, match results and league news appear here.</State>}
      {nothingHere && <State icon="check" label={filter === "needs" ? "Nothing needs you" : "Nothing unread"} title="You are all caught up" />}
      {needs.length > 0 ? (
        <section aria-label="Needs you" style={{ display: "grid", gap: 10 }}>
          <Head label="Needs you" count={needs.length} />
          {needs.map((n, i) => <Needs key={n.seq} note={n} lead={i === 0} onOpen={p.onOpen} />)}
        </section>
      ) : null}
      {days.map((g) => (
        <section key={g.label} aria-label={g.label} style={{ display: "grid", gap: 10 }}>
          <Head label={g.label} />
          <div className="raise" style={{ padding: 0 }}>
            {g.lines.map((l, i) => <Row key={l.note.seq} note={l.note} count={l.count} fresh={l.note.seq > p.lastRead} last={i === g.lines.length - 1} onOpen={p.onOpen} />)}
          </div>
        </section>
      ))}
      {p.items && p.items.length >= 50 && <div style={{ fontSize: 12, color: "var(--muted)" }}>Showing the latest 50.</div>}
    </Phone>
  );
}
