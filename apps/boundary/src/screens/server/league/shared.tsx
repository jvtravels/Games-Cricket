import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocalSearchParams } from "expo-router";
import { api, ApiError, type Fixture, type Season } from "../../../api/client";
import { useServer } from "../../../api/server";
import { back } from "../../../nav";
import { useDepsKey, useLatest } from "../../../hooks";

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

export const Btn = ({ kind = "p", label, onClick, children, disabled, grow }: { kind?: "p" | "s" | "g"; label: string; onClick: () => void; children: ReactNode; disabled?: boolean; grow?: boolean }) => (
  <button type="button" className={`btn ${kind}`} aria-label={label} onClick={onClick} disabled={disabled} style={{ flex: grow ? 1 : undefined, opacity: disabled ? 0.5 : 1 }}>{children}</button>
);

export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="card" style={{ padding: 16, display: "grid", gap: 10, borderStyle: "dashed" }}>
    <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{title}</div>
    <div style={{ fontSize: 13, color: "var(--muted)" }}>{text}</div>
    {children}
  </div>
);

export const Loading = ({ what }: { what: string }) => <div style={{ color: "var(--muted)", fontSize: 14 }} role="status">Loading {what}…</div>;

export const ErrorBox = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div className="card" role="alert" style={{ padding: 14, display: "grid", gap: 8, borderColor: "var(--ball)" }}>
    <div style={{ fontWeight: 700, fontSize: 14 }}>{message}</div>
    {onRetry && <Btn kind="s" label="Try again" onClick={onRetry}>Try again</Btn>}
  </div>
);

export const BackLink = ({ label = "Back", onClick }: { label?: string; onClick?: () => void }) => (
  <button type="button" onClick={onClick ?? back} aria-label={label} className="row" style={{ all: "unset", cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center", gap: 6, color: "var(--pitch-t)", fontWeight: 700, fontSize: 15 }}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
    {label}
  </button>
);

export const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;
export const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const overs = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;
export const nrr = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}`;
export const stageName = (s: string) => ({ league: "League", qualifier: "Qualifier", eliminator: "Eliminator", final: "Final", semi: "Semi-final" } as Record<string, string>)[s] ?? s.replace(/_/g, " ");
export const seasonStatus = (s: string) => ({ recruiting: "Recruiting", active: "In progress", playoffs: "Playoffs", completed: "Complete", cancelled: "Cancelled" } as Record<string, string>)[s] ?? s;
export const fixtureStatus = (s: string) => ({ scheduled: "Scheduled", live: "Live", completed: "Played", no_contest: "No contest", cancelled: "Cancelled" } as Record<string, string>)[s] ?? s;
export const DONE = new Set(["completed", "no_contest", "cancelled"]);

/** Loads data once (and again on reload or when deps change); optionally polls. Keeps the last good data on a failed poll. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[], pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useLatest(fn);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // New deps: drop the old data and show loading during render, then fetch in the effect below.
  const [key, changed] = useDepsKey(deps);
  if (changed) { setData(null); setLoading(true); }
  // Sets state only after the await; a manual reload shows loading first (see `reload` below).
  const run = useCallback(async () => {
    try { const d = await fnRef.current(); if (alive.current) { setData(d); setError(null); } }
    catch (e) { if (alive.current) setError(errText(e)); }
    finally { if (alive.current) setLoading(false); }
  }, [fnRef]);
  useEffect(() => { void run(); }, [run, key]);
  useEffect(() => { if (!pollMs) return; const t = setInterval(() => void run(), pollMs); return () => clearInterval(t); }, [pollMs, run]);
  return { data, error, loading, reload: () => { setLoading(true); return run(); }, setData };
}

export const useMyClubId = () => {
  const me = useServer((s) => s.me);
  // Signed-in state usually has /me already; only fetch it when it does not.
  const [fetched, setFetched] = useState<string | null>(null);
  useEffect(() => {
    if (me) return;
    let live = true;
    api.me().then((m) => { if (live) setFetched(m.club?.id ?? null); }).catch(() => {});
    return () => { live = false; };
  }, [me]);
  return me?.club?.id ?? fetched;
};

export const usePageParams = () => useLocalSearchParams<{ s?: string; f?: string }>();

const rank = (s: Season) => ({ playoffs: 0, active: 1, recruiting: 2, completed: 3, cancelled: 4 } as Record<string, number>)[s.status] ?? 5;

/** The season named by ?s=, else the member season that matters most right now. */
export function useSeason() {
  const { s } = usePageParams();
  const r = useLoad(async () => {
    if (s) return api.season(s);
    const mine = await api.myLeagues();
    return [...mine].sort((a, b) => rank(a) - rank(b))[0] ?? null;
  }, [s]);
  return r;
}

/** A fixture by ?f= (with ?s= to narrow the search); without ?f=, my next unplayed fixture from the calendar. */
export function useFixture() {
  const { f, s } = usePageParams();
  return useLoad(async (): Promise<{ fixture: Fixture; leagueName: string } | null> => {
    if (!f) {
      const cal = await api.calendar();
      const next = cal.find((c) => c.status === "live") ?? cal[0];
      return next ? { fixture: next, leagueName: next.league_name } : null;
    }
    const seasons = s ? [await api.season(s)] : await api.myLeagues();
    for (const se of seasons) {
      const hit = (await api.fixtures(se.id)).find((x) => x.id === f);
      if (hit) return { fixture: hit, leagueName: se.league_name };
    }
    return null;
  }, [f, s]);
}

/** Seconds left until `endsAt`, measured against the server's clock (offset taken when `serverTime` arrived). */
export function useServerCountdown(serverTime: string | undefined, endsAt: string | undefined) {
  const offset = useRef(0);
  // Server-corrected "now", read from the clock only at mount and in the timer, never during a re-render.
  const [now, setNow] = useState(() => (serverTime ? Date.parse(serverTime) : Date.now()));
  useEffect(() => { if (serverTime) offset.current = Date.parse(serverTime) - Date.now(); }, [serverTime]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now() + offset.current), 250); return () => clearInterval(t); }, []);
  if (!endsAt) return null;
  return Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000));
}

export const fxLink = (id: string, season: string) => `f=${id}&s=${season}`;
