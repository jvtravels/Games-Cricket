import { useEffect, useSyncExternalStore } from "react";
import { QueryClient, keepPreviousData, useQuery, type QueryKey } from "@tanstack/react-query";
import { api, ApiError, onWaking, type MarketCriteria } from "./client";
import { forgetLocalData } from "./local";
import { useLatest } from "../hooks";

/* Server state lives in one TanStack Query cache. Every read goes through api.* in client.ts, so Zod parsing,
   the offline read copy, the wake-up retries and idempotency keys are unchanged; this layer only decides when
   to fetch and what to keep. The cache is in memory only and is cleared on sign-out (clearServerState). */

export const queryClient = new QueryClient({
  defaultOptions: {
    // client.ts already retries reads while the host wakes; a second retry layer would only delay errors.
    // networkMode "always": client.ts answers from its offline copy when the network is down, so a query must
    // still run offline (TanStack's default would pause it). staleTime 0: every screen visit refetches, as before.
    // No refetch on focus: screens with a draft (lineup, plan) seed it from the first response.
    queries: { retry: false, staleTime: 0, gcTime: 5 * 60_000, refetchOnWindowFocus: false, networkMode: "always" },
    mutations: { retry: false, networkMode: "always" },
  },
});

/** Query keys. A key names exactly the data it holds, so a response for one season or auction can never be
 *  shown for another: switching ?s= switches the key, and a late answer for the old key lands in the old slot. */
type Id = string | null | undefined;
export const qk = {
  me: ["me"] as const,
  wallet: ["wallet"] as const,
  roster: ["club", "roster"] as const,
  lineup: ["club", "lineup"] as const,
  tactics: ["club", "tactics"] as const,
  inbox: ["inbox"] as const,
  calendar: ["me", "calendar"] as const,
  myLeagues: ["me", "leagues"] as const,
  discover: ["leagues", "discover"] as const,
  seasonPick: (s: Id) => ["season-pick", s ?? null] as const,
  fixturePick: (f: Id, s: Id) => ["fixture-pick", f ?? null, s ?? null] as const,
  season: (id: string) => ["season", id] as const,
  fixtures: (id: Id) => ["season", id ?? null, "fixtures"] as const,
  standings: (id: Id) => ["season", id ?? null, "standings"] as const,
  bracket: (id: Id) => ["season", id ?? null, "bracket"] as const,
  members: (id: Id) => ["season", id ?? null, "members"] as const,
  fixture: (id: Id) => ["fixture", id ?? null] as const,
  live: (id: Id) => ["fixture", id ?? null, "live"] as const,
  /** The live view where "no live match" is an answer, not an error (the result screen). */
  liveOrNone: (id: Id) => ["fixture", id ?? null, "live-or-none"] as const,
  scorecard: (id: string) => ["fixture", id, "scorecard"] as const,
  auctions: (crit: MarketCriteria & { limit?: number }) => ["market", "auctions", crit] as const,
  auction: (id: string) => ["market", "auction", id] as const,
  myBids: ["me", "bids"] as const,
  myListings: ["me", "listings"] as const,
  watchlist: ["me", "watchlist"] as const,
  savedSearches: ["me", "saved-searches"] as const,
  typicalPrice: (pid: Id) => ["market", "typical-price", pid ?? null] as const,
  training: (pid: Id) => ["club", "training", pid ?? null] as const,
  trades: ["trades"] as const,
  clubPlayers: (clubId: Id) => ["club-players", clubId ?? null] as const,
  historyFor: (clubId: Id) => ["club", clubId ?? null, "history"] as const,
  /** The full inbox (50 items) for the activity screen; the home card reads the short one. */
  accountInbox: ["inbox", "all"] as const,
};

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

export type Loaded<T> = { data: T | null; error: string | null; loading: boolean; reload: () => Promise<void>; setData: (d: T | null) => void };

/**
 * One server read, cached under `key`. Polls every `pollMs` while `active` (TanStack pauses polling while the
 * page is hidden). A failed refresh keeps the last good data and reports the error. `onData` runs once per new
 * response (for example to sync the server clock). `keep` shows the previous key's data while a new key loads
 * (market filters); without it a new key starts empty, so nothing from the old key is ever shown for the new one.
 */
export function useApiQuery<T>(key: QueryKey, fn: () => Promise<T>, o: { pollMs?: number; active?: boolean; enabled?: boolean; keep?: boolean; onData?: (d: T) => void } = {}): Loaded<T> {
  const { pollMs = 0, active = true, enabled = true } = o;
  const q = useQuery({ queryKey: key, queryFn: fn, enabled, refetchInterval: pollMs && active ? pollMs : false, placeholderData: o.keep ? keepPreviousData : undefined });
  const cb = useLatest(o.onData);
  const { data, dataUpdatedAt } = q;
  useEffect(() => { if (data !== undefined) cb.current?.(data); }, [data, dataUpdatedAt, cb]);
  return {
    data: q.data ?? null,
    error: q.error ? errText(q.error) : null,
    // Loading while there is nothing to show yet: the first fetch, or a retry after a failed first fetch.
    loading: enabled && q.data === undefined && (q.isPending || q.isFetching),
    reload: async () => { await q.refetch(); },
    setData: (d) => queryClient.setQueryData(key, d),
  };
}

/** Reads a slice from the cache without fetching it (the purse chip in the header reads what screens loaded). */
export function useCached<T>(key: QueryKey): T | undefined {
  return useQuery<T>({ queryKey: key, enabled: false }).data;
}

// The slices most screens share.
export const useMe = (enabled = true) => useApiQuery(qk.me, api.me, { enabled });
export const useWallet = (enabled = true) => useApiQuery(qk.wallet, api.wallet, { enabled });
export const useRoster = () => useApiQuery(qk.roster, api.roster);
export const useLineup = () => useApiQuery(qk.lineup, api.lineup);
export const useTactics = () => useApiQuery(qk.tactics, api.tactics);
export const useInbox = () => useApiQuery(qk.inbox, api.inbox);
export const useCalendar = () => useApiQuery(qk.calendar, api.calendar);
export const useMyLeagues = () => useApiQuery(qk.myLeagues, api.myLeagues);

/** Refetch the given slices now and wait for them; returns the first error as text, or null. */
export async function reloadInto(pairs: [QueryKey, () => Promise<unknown>][]): Promise<string | null> {
  try { await Promise.all(pairs.map(([queryKey, queryFn]) => queryClient.fetchQuery({ queryKey, queryFn, staleTime: 0 }))); return null; }
  catch (e) { return errText(e); }
}

/** Sign-out: forget every cached server response, the offline copy and pending write intents on this device. */
export function clearServerState() {
  queryClient.cancelQueries().catch(() => {});
  queryClient.clear();
  forgetLocalData();
}

/** Mark server slices out of date after a write; mounted screens refetch them. */
export const refresh = {
  /** Account, club, purse and players: after creating a club, a bid, a sale, a trade, a claim. */
  club: () => Promise.all([qk.me, qk.wallet, qk.roster].map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(() => undefined),
  /** Roster, lineup and tactics: after a squad change. */
  squad: () => Promise.all([qk.roster, qk.lineup, qk.tactics].map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(() => undefined),
  /** Purse, calendar and inbox. */
  home: () => Promise.all([qk.wallet, qk.calendar, qk.inbox].map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(() => undefined),
  wallet: () => queryClient.invalidateQueries({ queryKey: qk.wallet }),
  leagues: () => Promise.all([qk.myLeagues, qk.calendar, ["season"], ["season-pick"]].map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(() => undefined),
  market: () => Promise.all([["market"], qk.myBids, qk.myListings, qk.watchlist, qk.wallet].map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(() => undefined),
  all: () => queryClient.invalidateQueries(),
};

/** Refetch and wait, reporting an error: the squad screens after saving, the home cards after a claim. */
export const reloadSquad = () => reloadInto([[qk.roster, api.roster], [qk.lineup, api.lineup], [qk.tactics, api.tactics]]);
export const reloadHome = () => reloadInto([[qk.wallet, api.wallet], [qk.calendar, api.calendar], [qk.inbox, api.inbox]]);
/** Account, purse and roster (the old "load"): after a bid, a sale, a trade or creating a club. */
export const reloadClub = () => reloadInto([[qk.me, api.me], [qk.wallet, api.wallet], [qk.roster, api.roster]]);

let waking = false;
onWaking((w) => { waking = w; });
/** True while a read is waiting for the sleeping host to wake (see client.ts). */
export const useWaking = () => useSyncExternalStore((cb) => onWaking(() => cb()), () => waking, () => false);
