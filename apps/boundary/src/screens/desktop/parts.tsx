import type { CSSProperties, ReactNode } from "react";
import { navigate } from "../../nav";
import { Phone } from "../../ui/kit";

/** Desktop page frame: the Phone shell (top nav stays) widened to 1200px. */
export function Desk({ active, children }: { active: Parameters<typeof Phone>[0]["active"]; children: ReactNode }) {
  return <Phone active={active} wideMax={1200}>{children}</Phone>;
}

export const Panel = ({ title, action, children, style, raised }: { title?: string; action?: { label: string; to: string } | null; children: ReactNode; style?: CSSProperties; raised?: boolean }) => (
  <section className={raised ? "raise" : "card"} style={{ padding: 20, display: "grid", gap: 12, alignContent: "start", ...style }}>
    {title && (
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 className="serif" style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{title}</h2>
        {action && <button type="button" onClick={() => navigate(action.to)} style={{ all: "unset", cursor: "pointer", color: "var(--pitch-t)", fontWeight: 700, fontSize: 14 }}>{action.label}</button>}
      </div>
    )}
    {children}
  </section>
);

export const Muted = ({ children }: { children: ReactNode }) => <div style={{ fontSize: 14, color: "var(--muted)" }}>{children}</div>;

export const Stat = ({ l, v, s, color }: { l: string; v: ReactNode; s?: string; color?: string }) => (
  <div>
    <div className="lbl" style={{ color }}>{l}</div>
    <div className="serif num" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.1, color }}>{v}</div>
    {s && <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{s}</div>}
  </div>
);

export const Loading = ({ what }: { what: string }) => <div role="status" style={{ color: "var(--muted)", fontSize: 14 }}>Loading {what}…</div>;

export const Err = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="card" style={{ padding: 14, display: "grid", gap: 8, borderColor: "var(--ball)" }}>
    <div style={{ fontWeight: 700, fontSize: 14 }}>{message}</div>
    {onRetry && <button type="button" className="btn s" onClick={onRetry} style={{ justifySelf: "start" }}>Try again</button>}
  </div>
);

export const Empty = ({ title, text, cta }: { title: string; text: string; cta?: { label: string; to: string } }) => (
  <div className="card" style={{ padding: 16, display: "grid", gap: 8, borderStyle: "dashed" }}>
    <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{title}</div>
    <div style={{ fontSize: 14, color: "var(--muted)" }}>{text}</div>
    {cta && <button type="button" className="btn p" onClick={() => navigate(cta.to)} style={{ justifySelf: "start" }}>{cta.label}</button>}
  </div>
);

export const Seam = () => <div className="div" />;

/** Skill meter, value 0 to 100. */
export const Meter = ({ v }: { v: number }) => (
  <div role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} style={{ height: 6, borderRadius: 3, background: "var(--field)", overflow: "hidden", marginTop: 4 }}>
    <div style={{ width: `${Math.max(0, Math.min(100, v))}%`, height: "100%", background: "var(--pitch)" }} />
  </div>
);

export const ROLE_FILTERS = ["All", "Batters", "Bowlers", "All-rounders", "Keepers"] as const;
