import type { ReactNode } from "react";
import { Phone } from "../../ui/kit";
import { Ico } from "../../ui/art";
import { BackBtn, State, lakh } from "../server/market/shared";
import { Switch } from "../extra/parts";
import { PREF_ROWS, ago, collapse, iconFor, split, startsIn, targetFor, type Note, type Prefs } from "./model";

export type ViewProps = {
  items: Note[] | null; lastRead: number; unread: number; prefs: Prefs | null;
  loading?: boolean; error?: string | null; prefError?: string | null; offline?: boolean;
  onOpen: (dest: string) => void; onMarkAll: () => void; onPref: (k: keyof Prefs, v: boolean) => void;
  onRetry?: () => void; onBack?: () => void;
};

function Item({ note, count, fresh, urgent, onOpen }: { note: Note; count: number; fresh: boolean; urgent: boolean; onOpen: (d: string) => void }) {
  const to = targetFor(note);
  const price = typeof note.data.price_lakh === "number" ? ` Price ${lakh(note.data.price_lakh)}.` : "";
  const fee = typeof note.data.fee_lakh === "number" && note.data.fee_lakh > 0 ? ` Fee ${lakh(note.data.fee_lakh)}.` : "";
  const reward = typeof note.data.reward_lakh === "number" && note.data.reward_lakh > 0 ? ` Reward ${lakh(note.data.reward_lakh)}.` : "";
  const soon = note.kind === "fixture.reminder" ? ` ${startsIn(note.data.starts_at)}` : "";
  const inner: ReactNode = (
    <>
      <span aria-hidden style={{ width: 32, height: 32, borderRadius: 6, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: `1px ${urgent ? "solid" : "dashed"} var(--line)`, color: urgent ? "var(--pitch-t)" : "var(--muted)" }}>
        <Ico n={iconFor(note.kind)} size={18} />
      </span>
      <span style={{ display: "grid", gap: 2, flex: 1, minWidth: 0 }}>
        <span><b>{note.title}</b>{count > 1 && <span className="num" style={{ marginLeft: 6, color: "var(--muted)" }}>×{count}</span>}{fresh && <span className="chip" style={{ height: 20, fontSize: 11, marginLeft: 8 }}>New</span>}</span>
        <span style={{ fontSize: 13 }}>{note.body}{price}{fee}{reward}{soon}</span>
        <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{ago(note.created_at)}</span>
      </span>
      {to && <span aria-hidden style={{ color: "var(--pitch-t)" }}>›</span>}
    </>
  );
  const st = { padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, fontSize: 14, minHeight: 56 } as const;
  return to
    ? <button type="button" className="raise" aria-label={`${note.title}. ${to.label}`} onClick={() => onOpen(to.dest)} style={{ ...st, appearance: "none", font: "inherit", color: "inherit", textAlign: "left", boxSizing: "border-box", width: "100%", cursor: "pointer" }}>{inner}</button>
    : <div className="raise" style={st}>{inner}</div>;
}

function Section({ label, count, children }: { label: string; count?: number; children: ReactNode }) {
  return (
    <section aria-label={label} style={{ display: "grid", gap: 8 }}>
      <div className="lbl" style={{ display: "flex", justifyContent: "space-between" }}><span>{label}</span>{count ? <span className="num">{count}</span> : null}</div>
      {children}
    </section>
  );
}

export function NotificationsView(p: ViewProps) {
  const sections = p.items ? split(p.items, p.lastRead) : null;
  const sub = p.items ? (p.unread ? `${p.unread} new` : "All caught up") : "News and things that need you";
  const empty = p.items && p.items.length === 0;
  return (
    <Phone active="" noTabs bare title="Notifications" sub={sub}>
      <BackBtn label="previous screen" onClick={p.onBack} />
      {p.offline && <State tone="warn" icon="lock" label="Read only" title="You are offline">Showing what was last loaded. Updates and settings need a connection.</State>}
      {p.loading && !p.items && <State icon="clock" label="Loading" title="Loading your notifications" />}
      {p.error && <State tone="err" icon="lock" label="Not loaded" title={p.error}>{p.onRetry && <button type="button" className="btn s" onClick={p.onRetry} style={{ minHeight: 48 }}>Try again</button>}</State>}
      {empty && <State icon="bell" label="Nothing yet" title="You are all caught up">Outbid alerts, trade offers, match results and league news appear here.</State>}
      {p.unread > 0 && <div className="row" style={{ justifyContent: "flex-end" }}><button type="button" className="btn g" onClick={p.onMarkAll} style={{ minHeight: 44 }}>Mark all read</button></div>}
      {sections && sections.needs.length > 0 && (
        <Section label="Needs you" count={sections.needs.length}>
          {sections.needs.map((n) => <Item key={n.seq} note={n} count={1} fresh urgent onOpen={p.onOpen} />)}
        </Section>
      )}
      {sections && sections.news.length > 0 && (
        <Section label="Club news" count={sections.news.length}>
          {collapse(sections.news).map((l) => <Item key={l.note.seq} note={l.note} count={l.count} fresh urgent={false} onOpen={p.onOpen} />)}
        </Section>
      )}
      {sections && sections.earlier.length > 0 && (
        <Section label="Earlier">
          {collapse(sections.earlier).map((l) => <Item key={l.note.seq} note={l.note} count={l.count} fresh={false} urgent={false} onOpen={p.onOpen} />)}
        </Section>
      )}
      {p.items && p.items.length >= 50 && <div style={{ fontSize: 12, color: "var(--muted)" }}>Showing the latest 50.</div>}
      <Section label="What you hear about">
        {p.prefs
          ? PREF_ROWS.map((r) => <Switch key={r.key} label={r.label} hint={r.hint} on={p.prefs![r.key]} set={(v) => p.onPref(r.key, v)} />)
          : <div style={{ fontSize: 13, color: "var(--muted)" }}>Settings load with your notifications.</div>}
        {p.prefError && <div role="alert" style={{ fontSize: 13, color: "var(--err)" }}>{p.prefError}</div>}
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Auction, trade and league alerts are always shown.</div>
      </Section>
    </Phone>
  );
}
