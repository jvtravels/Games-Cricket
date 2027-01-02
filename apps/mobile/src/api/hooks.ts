import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Listing } from '@/components/ui/PlayerCard';

import { club as sample, listings as sampleListings } from '@/features/mock/data';

import { api } from './client';
import { apiConfigured } from './config';
import { Auction, AuctionPage, LiveView, MatchCommandOut, TossOut, BidOut, Lineup, Me, Roster, Season, StandingRow, type AuctionT, TypicalPrice, Wallet } from './schemas';
import { z } from 'zod';

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: ({ signal }) => api(Me, '/v1/me', { signal }), enabled: apiConfigured });
export const useWallet = () => useQuery({ queryKey: ['wallet'], queryFn: ({ signal }) => api(Wallet, '/v1/wallet', { signal }), enabled: apiConfigured });

export type ClubSummary = { name: string; city: string; purse: number; reserved: number; coins: number; live: boolean; loading: boolean; error: boolean };

// One summary for the screens: live server data when the API is configured, sample data otherwise.
// Balances are the server's; the client never computes them.
export function useClubSummary(): ClubSummary {
  const me = useMe();
  const w = useWallet();
  if (!apiConfigured) return { ...sample, live: false, loading: false, error: false };
  if (me.data?.club && w.data) {
    return { name: me.data.club.name, city: me.data.club.city, purse: w.data.purse_available + w.data.purse_reserved, reserved: w.data.purse_reserved, coins: w.data.coins_available, live: true, loading: false, error: false };
  }
  return { ...sample, live: false, loading: me.isLoading || w.isLoading, error: me.isError || w.isError };
}

// Time left from the SERVER clock (end_at - server_time), so a wrong phone clock cannot mislead.
export function timeLeft(a: Pick<AuctionT, 'end_at' | 'server_time'>): string {
  const s = Math.max(0, Math.floor((Date.parse(a.end_at) - Date.parse(a.server_time)) / 1000));
  if (s >= 86400) return `${Math.floor(s / 86400)}d`;
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}

const toListing = (a: AuctionT): Listing => ({ id: a.id, name: a.player.name, role: a.player.role, age: a.player.age, rating: a.player.rating, price: a.current_price_lakh, ends: timeLeft(a), leading: a.i_am_leading });

export const useAuctions = () => useQuery({ queryKey: ['auctions'], queryFn: ({ signal }) => api(AuctionPage, '/v1/market/auctions?limit=50', { signal }), enabled: apiConfigured, refetchInterval: 20_000 });
export const useAuction = (id: string) => useQuery({ queryKey: ['auction', id], queryFn: ({ signal }) => api(Auction, `/v1/market/auctions/${id}`, { signal }), enabled: apiConfigured && /^[0-9a-f-]{36}$/.test(id) });

export function useListings(): { items: Listing[]; live: boolean; loading: boolean; error: boolean } {
  const q = useAuctions();
  if (!apiConfigured) return { items: sampleListings, live: false, loading: false, error: false };
  if (q.data) return { items: q.data.items.map(toListing), live: true, loading: false, error: false };
  return { items: [], live: false, loading: q.isLoading, error: q.isError };
}

// One idempotency key per user tap, reused if the tap is retried, so a double-tap or network retry never double-bids.
export function usePlaceBid(auctionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ maxLakh, key }: { maxLakh: number; key: string }) => api(BidOut, `/v1/market/auctions/${auctionId}/bids`, { method: 'POST', body: { max_lakh: maxLakh }, key }),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['auctions'] }); void qc.invalidateQueries({ queryKey: ['auction', auctionId] }); void qc.invalidateQueries({ queryKey: ['wallet'] }); },
  });
}

// My bids and my listings (server truth; the sample session store is only used when no API is configured).
export const useMyBids = () => useQuery({ queryKey: ['my-bids'], queryFn: ({ signal }) => api(z.array(Auction), '/v1/me/bids', { signal }), enabled: apiConfigured });
export const useMyListings = () => useQuery({ queryKey: ['my-listings'], queryFn: ({ signal }) => api(z.array(Auction), '/v1/me/listings', { signal }), enabled: apiConfigured });

// Market guide price for a player (server-computed from recent sales; never a limit).
export const useTypicalPrice = (playerId: string | undefined) => useQuery({ queryKey: ['typical-price', playerId], queryFn: ({ signal }) => api(TypicalPrice, `/v1/market/typical-price?player_id=${playerId}`, { signal }), enabled: apiConfigured && !!playerId, staleTime: 5 * 60_000 });

// Leagues.
export const useMyLeagues = () => useQuery({ queryKey: ['my-leagues'], queryFn: ({ signal }) => api(z.array(Season), '/v1/me/leagues', { signal }), enabled: apiConfigured });
export const useStandings = (seasonId: string | undefined) => useQuery({ queryKey: ['standings', seasonId], queryFn: ({ signal }) => api(z.array(StandingRow), `/v1/seasons/${seasonId}/standings`, { signal }), enabled: apiConfigured && !!seasonId, refetchInterval: 60_000 });

// Squad: the server's roster and saved lineup.
export const useRoster = () => useQuery({ queryKey: ['roster'], queryFn: ({ signal }) => api(Roster, '/v1/club/roster', { signal }), enabled: apiConfigured });
export const useLineup = () => useQuery({ queryKey: ['lineup'], queryFn: ({ signal }) => api(Lineup, '/v1/club/lineup', { signal }), enabled: apiConfigured });

// Save the lineup. The server validates it; a 409 STALE_VERSION means the squad changed, so reload and retry.
export function useSaveLineup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ expectedRosterVersion, xi, bench, key }: { expectedRosterVersion: number; xi: string[]; bench: string[]; key: string }) =>
      api(Lineup, '/v1/club/lineup', { method: 'PUT', body: { expected_roster_version: expectedRosterVersion, xi, bench }, key }),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['lineup'] }); void qc.invalidateQueries({ queryKey: ['roster'] }); },
  });
}

// Live match (server-authoritative). Polls while the toss/over window is open; no client clock decides anything.
export const useLiveView = (fixtureId: string | undefined) => useQuery({
  queryKey: ['live', fixtureId],
  queryFn: ({ signal }) => api(LiveView, `/v1/fixtures/${fixtureId}/live`, { signal }),
  enabled: apiConfigured && !!fixtureId,
  refetchInterval: 2000,
});

export function useSubmitToss(fixtureId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ choice, key }: { choice: 'bat' | 'field'; key: string }) => api(TossOut, `/v1/fixtures/${fixtureId}/toss`, { method: 'POST', body: { choice }, key }),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['live', fixtureId] }); },
  });
}

export type LiveCommand = { over_no: number; intent?: string; bowler?: string; next_batter?: string; impact?: { incoming: string; outgoing: string } };
export function useSubmitCommand(fixtureId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cmd, key }: { cmd: LiveCommand; key: string }) => api(MatchCommandOut, `/v1/fixtures/${fixtureId}/commands`, { method: 'POST', body: cmd, key }),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['live', fixtureId] }); },
  });
}

export function useCreateListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ playerId, reserveLakh, key }: { playerId: string; reserveLakh: number; key: string }) =>
      api(Auction, '/v1/market/auctions', { method: 'POST', body: { player_id: playerId, reserve_lakh: reserveLakh, duration_hours: 24 }, key }),
    onSettled: () => { for (const k of ['auctions', 'my-listings', 'roster', 'wallet']) void qc.invalidateQueries({ queryKey: [k] }); },
  });
}
