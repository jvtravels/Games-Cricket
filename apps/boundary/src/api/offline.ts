import { useSyncExternalStore } from "react";

// Read-only offline fallback: the last good response of a few own-club GETs, kept on this device.
// Never cached: live matches, bids and max bids, tactics, trades, inbox, exports, anything with a write.
// Keyed by account (learned from GET /me) so one account never sees another's copy, and cleared on sign-out.
// Reads only; actions still need the server. Paths must match client.ts exactly.
const OK = [
  /^\/me$/, /^\/wallet$/, /^\/club\/roster$/, /^\/club\/lineup$/, /^\/me\/calendar$/,
  /^\/seasons\/[\w-]+$/, /^\/seasons\/[\w-]+\/standings$/, /^\/fixtures\/[\w-]+\/scorecard$/,
  /^\/fixtures\/[\w-]+\/analysis$/, /^\/me\/matches$/, // finished matches never change; own club only
  /^\/rules\/conditions$/, // published rules, the same for everyone
  /^\/support\/reports\/mine$/, // the caller's own support reports, read-only while offline
];
const K = "boundary.offline.v1:";
const ACCOUNT = `${K}account`;
let staleAt: number | null = null;
const subs = new Set<() => void>();
const set = (v: number | null) => { if (v !== staleAt) { staleAt = v; subs.forEach((f) => f()); } };

const store = (): Storage | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const account = (): string | null => { try { return store()?.getItem(ACCOUNT) ?? null; } catch { return null; } };
const keyFor = (acct: string, path: string) => `${K}${acct}:${path}`;
function removeAll(ls: Storage) {
  const keys: string[] = [];
  for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k?.startsWith(K)) keys.push(k); }
  keys.forEach((k) => ls.removeItem(k));
}
const accountOf = (json: unknown): string | null => {
  const id = json && typeof json === "object" ? (json as { account_id?: unknown }).account_id : null;
  return typeof id === "string" && id ? id : null;
};

export const cacheable = (method: string, path: string) => method === "GET" && OK.some((r) => r.test(path.split("?")[0]));

export function saveRead(path: string, json: unknown) {
  try {
    const ls = store();
    if (ls) {
      // GET /me names the account. A different account than the saved copy's means the old copy goes.
      const fromMe = path.split("?")[0] === "/me" ? accountOf(json) : null;
      if (fromMe && fromMe !== account()) { removeAll(ls); ls.setItem(ACCOUNT, fromMe); }
      const acct = account();
      if (acct) ls.setItem(keyFor(acct, path), JSON.stringify({ t: Date.now(), json }));
    }
  } catch { /* storage full or blocked */ }
  set(null);
}
export function loadRead(path: string): { t: number; json: unknown } | null {
  try {
    const acct = account();
    const s = acct ? store()?.getItem(keyFor(acct, path)) : null;
    return s ? JSON.parse(s) : null;
  } catch { return null; }
}
export const markStale = (t: number) => set(staleAt === null ? t : Math.min(staleAt, t));
/** When the oldest saved copy on screen was fetched, or null when everything shown is fresh. */
export const staleSince = () => staleAt;
export function clearOffline() {
  try { const ls = store(); if (ls) removeAll(ls); } catch { /* ignore */ }
  set(null);
}
export const useStaleAt = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => staleAt, () => null);
