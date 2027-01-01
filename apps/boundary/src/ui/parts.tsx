import type { CSSProperties, ReactNode } from "react";
import { back, navigate } from "../nav";
import { Ico } from "./art";
import { tierOf } from "./game";

/* Small controls shared by the server screens and the local prototype. Nothing here reads game state,
   so the online build can use them without pulling in the prototype store or match engine. */

export const BackBtn = ({ label = "Back to squad" }: { label?: string }) => (
  <button onClick={() => back()} aria-label={label} className="row" style={{ all: "unset", cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center", gap: 6, color: "var(--pitch-t)", fontWeight: 700, fontSize: 15 }}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
    {label}
  </button>
);

export const Notice = ({ icon, tone, title, body }: { icon: string; tone: "warn" | "err" | "info"; title: string; body: string }) => (
  <div className="card row" role="alert" style={{ padding: "10px 12px", gap: 10, alignItems: "flex-start", borderColor: tone === "warn" ? "var(--pitch)" : tone === "err" ? "var(--err)" : "var(--line)", borderStyle: tone === "info" ? "dashed" : "solid" }}>
    <span style={{ color: tone === "err" ? "var(--err)" : "var(--pitch-t)", marginTop: 1, flex: "none" }}><Ico n={icon} size={20} /></span>
    <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{body}</div></div>
  </div>
);

export const OvrBadge = ({ ovr, s = 30 }: { ovr: number; s?: number }) => {
  const t = tierOf(ovr);
  return <span className="serif num" aria-label={`Rating ${ovr}, ${t.name}`} style={{ width: s, height: s, borderRadius: 6, background: t.c, color: t.ink, display: "grid", placeItems: "center", fontSize: s * 0.58, fontWeight: 800, flex: "none" }}>{ovr}</span>;
};

export function SegC<T extends string>({ items, value, onChange, label }: { items: readonly { v: T; l: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="row" role="radiogroup" aria-label={label} style={{ gap: 4, padding: 4, background: "var(--field)", borderRadius: 6 }}>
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

/** Button with an optional accessible label and flex factor (squad screens). */
export const Btn = ({ children, kind = "p", onClick, disabled, label, flex, style }: { children: ReactNode; kind?: "p" | "s" | "g"; onClick: () => void; disabled?: boolean; label?: string; flex?: number; style?: CSSProperties }) => (
  <button className={`btn ${kind}`} onClick={onClick} disabled={disabled} aria-label={label} style={{ flex, opacity: disabled ? 0.45 : 1, cursor: disabled ? "default" : "pointer", ...style }}>{children}</button>
);

/** Button with a required accessible label that can grow to fill a row (club and account screens). */
export const ActBtn = ({ kind = "p", label, onClick, children, disabled, grow }: { kind?: "p" | "s" | "g"; label: string; onClick: () => void; children: ReactNode; disabled?: boolean; grow?: boolean }) => (
  <button type="button" className={`btn ${kind}`} aria-label={label} onClick={onClick} disabled={disabled} style={{ flex: grow ? 1 : undefined, opacity: disabled ? 0.5 : 1 }}>{children}</button>
);

export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="card" style={{ padding: 16, display: "grid", gap: 10, borderStyle: "dashed" }}>
    <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{title}</div>
    <div style={{ fontSize: 13, color: "var(--muted)" }}>{text}</div>
    {children}
  </div>
);

export const Back = ({ to, label = "Back" }: { to: string; label?: string }) => (
  <div className="row"><ActBtn kind="g" label={label} onClick={() => navigate(to)}>{label}</ActBtn></div>
);

export const Row = ({ children, label, onClick }: { children: ReactNode; label?: string; onClick?: () => void }) => {
  const st = { padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between", fontSize: 14, minHeight: 48 } as const;
  return onClick
    ? <button type="button" className="raise" aria-label={label} onClick={onClick} style={{ ...st, appearance:"none" as const, font:"inherit", color:"inherit", textAlign:"left" as const, boxSizing:"border-box" as const, width:"100%", cursor:"pointer" }}>{children}</button>
    : <div className="raise" style={st}>{children}</div>;
};

export const Switch = ({ label, on, set, hint }: { label: string; on: boolean; set: (v: boolean) => void; hint?: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} className="raise" style={{ appearance:"none" as const, font:"inherit", color:"inherit", textAlign:"left" as const, boxSizing:"border-box" as const, width:"100%", cursor:"pointer", display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", minHeight: 56 }}>
    <span style={{ flex: 1 }}><span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{label}</span>{hint && <span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{hint}</span>}</span>
    <span aria-hidden style={{ width: 48, height: 28, borderRadius: 14, background: on ? "var(--pitch)" : "var(--chip2)", position: "relative", flex: "none" }}>
      <span style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 22, height: 22, borderRadius: 11, background: "var(--on-pitch)", transition: "left .12s" }} />
    </span>
    <span style={{ fontSize: 12, fontWeight: 700, width: 24, color: on ? "var(--pitch-t)" : "var(--muted)" }}>{on ? "On" : "Off"}</span>
  </button>
);
