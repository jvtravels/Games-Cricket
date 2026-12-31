import type { ReactNode } from "react";
import { back } from "../../nav";
import { Ico } from "../../ui/art";
import { tierOf } from "../../ui/game";
import type { Lineup, Player } from "../../game/types";
import { lineupIssues, type LineupIssue } from "../../store";

export const surname = (n: string) => n.split(" ").slice(1).join(" ") || n;

export const BackBtn = ({ label = "Back to squad" }: { label?: string }) => (
  <button onClick={() => back()} aria-label={label} className="row" style={{ all: "unset", cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center", gap: 6, color: "var(--pitch-t)", fontWeight: 700, fontSize: 15 }}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
    {label}
  </button>
);

export const Notice = ({ icon, tone, title, body }: { icon: string; tone: "warn" | "err" | "info"; title: string; body: string }) => (
  <div className="card row" role="alert" style={{ padding: "10px 12px", gap: 10, alignItems: "flex-start", borderColor: tone === "warn" ? "var(--bail)" : tone === "err" ? "var(--ball)" : "var(--line)", borderStyle: tone === "info" ? "dashed" : "solid" }}>
    <span style={{ color: tone === "warn" ? "var(--bail)" : tone === "err" ? "var(--ball-t)" : "var(--pitch-t)", marginTop: 1, flex: "none" }}><Ico n={icon} size={20} /></span>
    <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{body}</div></div>
  </div>
);

export const OvrBadge = ({ ovr, s = 30 }: { ovr: number; s?: number }) => {
  const t = tierOf(ovr);
  return <span className="serif num" aria-label={`Rating ${ovr}, ${t.name}`} style={{ width: s, height: s, borderRadius: 7, background: t.c, color: t.ink, display: "grid", placeItems: "center", fontSize: s * 0.58, fontWeight: 800, flex: "none" }}>{ovr}</span>;
};

export function SegC<T extends string>({ items, value, onChange, label }: { items: readonly { v: T; l: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="row" role="radiogroup" aria-label={label} style={{ gap: 4, padding: 4, background: "var(--field)", borderRadius: 8 }}>
      {items.map((x) => {
        const on = x.v === value;
        return (
          <button key={x.v} role="radio" aria-checked={on} onClick={() => onChange(x.v)} style={{ all: "unset", cursor: "pointer", flex: 1, height: 44, display: "grid", placeItems: "center", borderRadius: 6, fontWeight: 700, fontSize: 14, background: on ? "var(--pitch)" : "transparent", color: on ? "var(--on-pitch)" : "var(--ink)", whiteSpace: "nowrap", textAlign: "center" }}>{x.l}</button>
        );
      })}
    </div>
  );
}

export const Arrow = ({ up, label, off, onClick }: { up: boolean; label: string; off?: boolean; onClick: () => void }) => (
  <button aria-label={label} disabled={off} onClick={onClick} style={{ all: "unset", cursor: off ? "default" : "pointer", width: 44, height: 44, borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", display: "grid", placeItems: "center", color: off ? "var(--line)" : "var(--ink)", flex: "none" }}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={up ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg>
  </button>
);

export const Btn = ({ children, kind = "p", onClick, disabled, label, flex, style }: { children: ReactNode; kind?: "p" | "s" | "g"; onClick: () => void; disabled?: boolean; label?: string; flex?: number; style?: React.CSSProperties }) => (
  <button className={`btn ${kind}`} onClick={onClick} disabled={disabled} aria-label={label} style={{ flex, opacity: disabled ? 0.45 : 1, cursor: disabled ? "default" : "pointer", ...style }}>{children}</button>
);

export const ISSUE_TEXT: Record<LineupIssue, [string, string]> = {
  keeper: ["Needs a wicketkeeper", "The XI needs one keeper and at least 5 bowlers."],
  bowlers: ["Needs at least 5 bowlers", "The XI needs one keeper and at least 5 bowlers."],
  captain: ["Needs a captain", "Choose a captain from your XI."],
  size: ["XI must have 11 players", "Pick exactly 11 players for the starting XI."],
};

export function issueNotices(squad: Player[], l: Lineup) {
  const issues = lineupIssues(squad, l);
  const xi = l.xi.map((id) => squad.find((p) => p.id === id)).filter(Boolean) as Player[];
  const bowlers = xi.filter((p) => p.bowl >= 50).length;
  return issues.map((i) => {
    const [title, base] = ISSUE_TEXT[i];
    const extra = i === "bowlers" ? ` Bowlers: ${bowlers} ready.` : i === "keeper" ? " Keeper: none yet." : i === "size" ? ` XI has ${xi.length}.` : "";
    return { i, title, body: base + extra };
  });
}

export const sameLineup = (a: Lineup, b: Lineup) => a.captain === b.captain && a.xi.join() === b.xi.join() && a.bench.join() === b.bench.join();
