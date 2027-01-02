import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { api, ApiError, type Auction } from "../../../api/client";
import { Ico } from "../../../ui/art";
import { back } from "../../../nav";
import { plainDuration } from "../../../validate";
import { useDepsKey, useLatest } from "../../../hooks";
import { formatMoney } from "../../../money";

/** A purse amount in the player's chosen currency (display only; see src/money.ts). */
export const lakh = (n: number) => formatMoney(n);
export const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");
/** Bid stepper size, mirrors the server minimum increment (the server still validates every bid). */
export const stepFor = (price: number) => (price < 100 ? 5 : price < 500 ? 10 : 25);

export type Tone = "err" | "warn" | "info" | "ok";
const toneStyle = (t: Tone): CSSProperties =>
  t === "err" ? { border: "1.5px solid var(--err)", background: "var(--err-bg)" }
  : t === "warn" ? { border: "1.5px dashed var(--pitch-t)", background: "transparent" }
  : t === "ok" ? { border: "1px solid var(--pitch)", background: "var(--pitch-d)" }
  : { border: "1px solid var(--line)", background: "var(--card)" };
const toneText = (t: Tone) => (t === "err" ? "var(--err)" : "var(--pitch-t)");

export function State({ tone = "info", icon, label, title, children }: { tone?: Tone; icon: string; label: string; title: string; children?: ReactNode }) {
  return (
    <div role={tone === "err" ? "alert" : "status"} style={{ borderRadius: 6, padding: 14, display: "grid", gap: 8, ...toneStyle(tone) }}>
      <div className="row" style={{ gap: 8, color: toneText(tone) }}><Ico n={icon} size={20} /><span style={{ fontSize: 12, fontWeight: 700 }}>{label}</span></div>
      <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.15 }}>{title}</div>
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
    <button type="button" onClick={onClick ?? back} aria-label={`Back to ${label}`} style={{ all: "unset", cursor: "pointer", display: "flex", alignItems: "center", gap: 4, color: "var(--pitch-t)", fontWeight: 700, fontSize: 15, minHeight: 44 }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
      Back to {label}
    </button>
  );
}

export function fmt(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
}
/** Time left as a live ticking counter at any length: "2d 04:12:09", "4:12:09", "12:09". */
export const timeLeft = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86_400);
  if (d === 0) return fmt(ms);
  const r = s % 86_400, p = (n: number) => String(n).padStart(2, "0");
  return `${d}d ${p(Math.floor(r / 3600))}:${p(Math.floor((r % 3600) / 60))}:${p(r % 60)}`;
};
/** The auction's end as a local clock time: "3:45 pm", "tomorrow 3:45 pm", "Mon 6 Jan, 3:45 pm". */
export function endsAt(endIso: string, now: number): string {
  const end = new Date(endIso); const today = new Date(now);
  if (Number.isNaN(end.getTime())) return "";
  const time = end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(end) - day(today)) / 86_400_000);
  if (diff === 0) return `today ${time}`;
  if (diff === 1) return `tomorrow ${time}`;
  return `${end.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}
export const spoken = (ms: number) => {
  if (ms >= 3_600_000) return plainDuration(ms);
  const s = Math.max(0, Math.ceil(ms / 1000)); const m = Math.floor(s / 60);
  return m > 0 ? `${m} minute${m === 1 ? "" : "s"} ${s % 60} seconds` : `${s} seconds`;
};

/** Server-corrected clock. Each fetch result calls `sync(server_time)`; `now()` is then server time. */
export function useServerClock() {
  const offset = useRef(0);
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  const sync = useCallback((serverTime: string) => { const t = Date.parse(serverTime); if (!Number.isNaN(t)) offset.current = t - Date.now(); }, []);
  const now = () => Date.now() + offset.current;
  return { sync, now };
}

type Loaded<T> = { data: T | null; error: string | null; loading: boolean; reload: () => Promise<void> };
/** Fetch + optional polling. `active` false stops polling. Errors keep the last good data. */
export function useFetched<T>(fn: () => Promise<T>, deps: unknown[], pollMs = 0, active = true, onData?: (d: T) => void): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useLatest(fn);
  const cb = useLatest(onData);
  // New deps: show loading now (during render, not in an effect), then fetch in the effect below.
  const [key, changed] = useDepsKey(deps);
  if (changed) setLoading(true);
  const reload = useCallback(async () => {
    try { const d = await fnRef.current(); setData(d); setError(null); cb.current?.(d); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [fnRef, cb]);
  useEffect(() => { void reload(); }, [reload, key]);
  useEffect(() => {
    if (!pollMs || !active) return;
    const t = setInterval(() => { if (typeof document === "undefined" || !document.hidden) void reload(); }, pollMs);
    return () => clearInterval(t);
  }, [pollMs, active, reload]);
  return { data, error, loading, reload };
}

export const fetchAuction = (id: string) => api.auction(id);
export type { Auction };

export const STATE_TEXT: Record<string, string> = { leading: "You are leading", outbid: "You were outbid", awaiting_settlement: "Settling", won: "Won", lost: "Lost", cancelled: "Cancelled", expired: "Expired" };
export const mineChip = (a: Auction): { text: string; kind: "lead" | "out" | "sell" | "won" | "lost" | "wait" } | null => {
  if (a.i_am_seller) return { text: "Your listing", kind: "sell" };
  if (a.my_max_lakh == null) return null;
  const s = a.my_state;
  if (s) return { text: STATE_TEXT[s] ?? s, kind: s === "leading" ? "lead" : s === "outbid" ? "out" : s === "won" ? "won" : s === "awaiting_settlement" ? "wait" : "lost" };
  if (a.status === "open") return a.i_am_leading ? { text: "You are leading", kind: "lead" } : { text: "You were outbid", kind: "out" };
  return a.i_am_leading ? { text: "Won", kind: "won" } : { text: "Lost", kind: "lost" };
};
export function Chip({ c }: { c: NonNullable<ReturnType<typeof mineChip>> }) {
  const st: CSSProperties = c.kind === "out" ? { background: "var(--ink)", color: "var(--paper)", borderColor: "var(--ink)", fontWeight: 700 } : c.kind === "lead" || c.kind === "won" ? { borderColor: "var(--pitch)", color: "var(--pitch-t)" } : {};
  return <span className="chip" style={{ height: 22, fontSize: 12, ...st }}>{c.text}</span>;
}
