import { useSyncExternalStore } from "react";

// Read-only offline fallback: the last good response of a few own-club GETs, kept on this device.
// Never cached: live matches, bids and max bids, tactics, trades, inbox, exports, anything with a write.
// Cleared on sign-out. Reads only; actions still need the server.
const OK = [/^\/me$/, /^\/wallet$/, /^\/club\/roster$/, /^\/club\/lineup$/, /^\/seasons\/[\w-]+$/, /^\/seasons\/[\w-]+\/table$/, /^\/calendar/, /^\/fixtures\/[\w-]+\/scorecard$/];
const K = "boundary.offline.v1:";
let staleAt: number | null = null;
const subs = new Set<() => void>();
const set = (v: number | null) => { if (v !== staleAt) { staleAt = v; subs.forEach((f) => f()); } };

export const cacheable = (method: string, path: string) => method === "GET" && OK.some((r) => r.test(path.split("?")[0]));
export function saveRead(path: string, json: unknown) {
  try { globalThis.localStorage?.setItem(K + path, JSON.stringify({ t: Date.now(), json })); } catch { /* storage full or blocked */ }
  set(null);
}
export function loadRead(path: string): { t: number; json: unknown } | null {
  try { const s = globalThis.localStorage?.getItem(K + path); return s ? JSON.parse(s) : null; } catch { return null; }
}
export const markStale = (t: number) => set(staleAt === null ? t : Math.min(staleAt, t));
export function clearOffline() {
  try { const ls = globalThis.localStorage; if (ls) Object.keys(ls).filter((k) => k.startsWith(K)).forEach((k) => ls.removeItem(k)); } catch { /* ignore */ }
  set(null);
}
export const useStaleAt = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => staleAt, () => null);
