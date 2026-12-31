import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Ico } from "../../ui/art";
import { back } from "../../nav";
import { useGame } from "../../store";
import type { Listing } from "../../game/types";

export type Tone = "err" | "warn" | "info" | "ok";
const toneStyle = (t: Tone): CSSProperties =>
  t === "err" ? { border: "1.5px solid var(--ball)", background: "rgba(217,58,38,.08)" }
  : t === "warn" ? { border: "1.5px dashed var(--bail)", background: "transparent" }
  : t === "ok" ? { border: "1px solid var(--pitch)", background: "var(--pitch-d)" }
  : { border: "1px solid var(--line)", background: "var(--card)" };
const toneText = (t: Tone) => (t === "err" ? "var(--ball-t)" : t === "warn" ? "var(--bail)" : "var(--pitch-t)");

export function State({ tone = "info", icon, label, title, children }: { tone?: Tone; icon: string; label: string; title: string; children?: ReactNode }) {
  return (
    <div role={tone === "err" ? "alert" : "status"} style={{ borderRadius: 6, padding: 14, display: "grid", gap: 8, ...toneStyle(tone) }}>
      <div className="row" style={{ gap: 8, color: toneText(tone) }}><Ico n={icon} size={20} /><span style={{ fontSize: 12, fontWeight: 700 }}>{label}</span></div>
      <div className="serif" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15 }}>{title}</div>
      {children && <div style={{ fontSize: 15, lineHeight: 1.4 }}>{children}</div>}
    </div>
  );
}

export const KV = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="row" style={{ justifyContent: "space-between", minHeight: 30, gap: 12 }}>
    <span style={{ fontSize: 14, color: "var(--muted)" }}>{k}</span>
    <span className="num" style={{ fontWeight: 700, fontSize: 15, textAlign: "right" }}>{v}</span>
  </div>
);

export function BackBtn({ label, onClick }: { label: string; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick ?? back} aria-label={`Back to ${label}`} className="row" style={{ all: "unset", cursor: "pointer", display: "flex", alignItems: "center", gap: 4, color: "var(--pitch-t)", fontWeight: 700, fontSize: 15, minHeight: 44 }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
      Back to {label}
    </button>
  );
}

/** Re-renders every second with Date.now(); also nudges the store tick so listings settle. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => { const n = Date.now(); setNow(n); useGame.getState().tick(n); }, 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function fmt(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
}
export const spoken = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000)); const m = Math.floor(s / 60);
  return m > 0 ? `${m} minute${m === 1 ? "" : "s"} ${s % 60} seconds` : `${s} seconds`;
};

export type Mine = "leading" | "outbid" | "won" | "lost" | "none";
export function mineOf(l: Listing): Mine {
  if (l.status === "won") return "won";
  if (l.status === "lost") return "lost";
  if (l.status === "live" && l.userMax > 0) return l.leader === "user" ? "leading" : "outbid";
  return "none";
}
export const roleLine = (l: Listing) => `${l.player.role}, ${l.player.age}`;
