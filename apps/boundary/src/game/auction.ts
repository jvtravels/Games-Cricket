import type { Listing, Player } from "./types";
import { rand } from "./rng";
import { genPlayer } from "./seed";

export const MAX_SQUAD = 18;
export const inc = (current: number) => Math.max(1, Math.floor(current * 0.05));
export const nextMin = (l: Listing) => (l.bids === 0 ? l.reserve : l.current + inc(l.current));
export const AUCTION_MS = 4 * 60_000;

export function newListing(seed: number, k: number, now: number, firstWave = false): Listing {
  const player: Player = genPlayer(seed, k, 68);
  const reserve = Math.round((player.ovr - 40) * 1.6 / 5) * 5 || 20;
  const dur = firstWave ? 40_000 + rand(seed, k + 3) * AUCTION_MS : 90_000 + rand(seed, k + 3) * AUCTION_MS;
  return {
    id: `L${seed}_${k}`, player, reserve, current: reserve, bids: 0, leader: "none", userMax: 0,
    rivalMax: Math.round(reserve * (1.05 + rand(seed, k + 1) * 0.9)), rivalBumped: false,
    rivalBumpAt: now + dur * (0.5 + rand(seed, k + 2) * 0.4), endsAt: now + dur, status: "live",
  };
}

export type BidError = "ended" | "below_min" | "insufficient" | "squad_full";
/** Proxy bid: the user's private maximum. Returns the updated listing (or an error). */
export function applyBid(l: Listing, max: number, now: number, available: number, squadSize: number): Listing | BidError {
  if (l.status !== "live" || now >= l.endsAt) return "ended";
  if (squadSize >= MAX_SQUAD) return "squad_full";
  if (max < nextMin(l)) return "below_min";
  const extra = max - (l.leader === "user" ? l.userMax : 0);
  if (extra > available) return "insufficient";
  const n = { ...l, userMax: max, bids: l.bids + 1, outbid: false };
  if (max > l.rivalMax) { n.leader = "user"; n.current = Math.min(max, Math.max(l.reserve, l.rivalMax + inc(l.rivalMax))); }
  else { n.leader = "rival"; n.current = Math.min(l.rivalMax, max + inc(max)); n.outbid = true; }
  if (l.endsAt - now < 60_000) n.endsAt = Math.min(now + 120_000, l.endsAt + 120_000);
  return n;
}
/** Rival behaviour each tick: a late bump of the rival maximum creates real tension. */
export function rivalTick(l: Listing, now: number): Listing {
  if (l.status !== "live" || l.rivalBumped || now < l.rivalBumpAt || l.leader !== "user") return l;
  const n = { ...l, rivalBumped: true, rivalMax: Math.round(l.rivalMax * 1.25) };
  if (n.rivalMax > l.userMax) { n.leader = "rival"; n.current = Math.min(n.rivalMax, l.userMax + inc(l.userMax)); n.outbid = true; n.bids++; }
  else n.current = Math.min(l.userMax, n.rivalMax + inc(n.rivalMax));
  return n;
}
