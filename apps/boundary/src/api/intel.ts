import { z } from "zod";
import { call, SPEC_CODES, TypicalPrice } from "./client";

// Market intelligence and detailed player profiles (backend/app/domains/market/insight.py, players/profile.py).
// Read-only guidance: aggregate prices only, never other clubs' bids, maxima or a player's retirement age.
const Attrs = { batting: z.number(), bowling: z.number(), fielding: z.number(), pace_handling: z.number(), spin_handling: z.number(), power: z.number(), accuracy: z.number(), composure: z.number() };

export const AuctionInsight = z.object({
  auction_id: z.string(), player_id: z.string(), valuation: TypicalPrice,
  comparables: z.array(z.object({ player_id: z.string(), name: z.string(), role: z.string(), age: z.number(), rating: z.number(), price_lakh: z.number(), sold_at: z.string() })),
  budget: z.object({ purse_available: z.number(), purse_reserved: z.number(), held_here: z.number(), min_next_bid_lakh: z.number(), squad_size: z.number(), squad_max: z.number() }),
  development: z.object({ rating: z.number(), potential: z.number(), room: z.number(), xp_per_session: z.number(), prime_years_left: z.number(), declining: z.boolean(), max_gain_per_cycle: z.number(), note: z.string() }),
  fit: z.object({ role: z.string(), owned_in_role: z.number(), template_in_role: z.number(), rank_in_role: z.number() }),
  replacement: z.object({ player_id: z.string(), name: z.string(), age: z.number(), rating: z.number(), deltas: z.record(z.string(), z.number()) }).nullable(),
  signals: z.array(z.object({ key: z.string(), label: z.string(), why: z.string(), value: z.number(), squad_best: z.number().nullable(), rank: z.number() })),
  risks: z.array(z.object({ code: z.string(), severity: z.enum(["info", "warn"]), text: z.string() })),
});
export type AuctionInsight = z.infer<typeof AuctionInsight>;

export const ComparePlayer = z.object({ id: z.string(), name: z.string(), role: z.string(), age: z.number(), rating: z.number(), potential: z.number(), ...Attrs, mine: z.boolean(), auction_id: z.string().nullable() });
export type ComparePlayer = z.infer<typeof ComparePlayer>;

const Week = z.object({ weeks_ago: z.number(), sales: z.number(), median_lakh: z.number().nullable() });
export const MarketTrends = z.object({ weeks: z.number(), min_sales: z.number(), cells: z.array(z.object({ role: z.string(), band: z.string(), sales: z.number(), median_lakh: z.number().nullable(), by_week: z.array(Week) })) });
export type MarketTrends = z.infer<typeof MarketTrends>;

export const TransferReview = z.object({
  note: z.string(),
  items: z.array(z.object({
    player_id: z.string(), name: z.string(), role: z.string(), age: z.number(), rating_now: z.number(), bought_lakh: z.number(), bought_at: z.string(),
    status: z.enum(["in_squad", "sold", "left"]), skill_points_gained: z.number(), sold_lakh: z.number().nullable(), sold_at: z.string().nullable(),
    net_lakh: z.number().nullable(), value_now_lakh: z.number().nullable(),
  })),
});
export type TransferReview = z.infer<typeof TransferReview>;

export const PlayerProfile = z.object({
  id: z.string(), name: z.string(), age: z.number(), role: z.string(), secondary_role: z.string().nullable(),
  batting_hand: z.enum(["Right", "Left"]), bowling_style: z.string().nullable(), region: z.string(), identity_note: z.string(),
  rating: z.number(), potential: z.number().nullable(), stage: z.string().nullable(),
  franchise: z.object({ kind: z.enum(["club", "pool", "retired"]), club_id: z.string().nullable(), name: z.string() }),
  mine: z.boolean(), auction_id: z.string().nullable(), full: z.boolean(), tradable: z.boolean().nullable(),
  groups: z.array(z.object({ name: z.string(), attributes: z.array(z.object({ key: z.string(), label: z.string(), value: z.number().nullable(), effect: z.string() })) })),
  training: z.object({ sessions: z.number(), points_gained: z.number(), last_at: z.string().nullable(), xp_per_session: z.number() }).nullable(),
  specialisations: z.array(z.object({ code: z.enum(SPEC_CODES), group: z.enum(["batting", "bowling", "all_rounder"]), label: z.string(), effect: z.string() })).nullable(),
  specialisation_note: z.string(),
});
export type PlayerProfile = z.infer<typeof PlayerProfile>;

export const intelApi = {
  insight: (auctionId: string) => call(AuctionInsight, "GET", `/market/auctions/${encodeURIComponent(auctionId)}/insight`),
  compare: (ids: string[]) => call(z.object({ players: z.array(ComparePlayer) }), "GET", `/players/compare?ids=${ids.map(encodeURIComponent).join(",")}`),
  trends: () => call(MarketTrends, "GET", "/market/trends"),
  transferReview: () => call(TransferReview, "GET", "/me/transfer-review"),
  profile: (playerId: string) => call(PlayerProfile, "GET", `/players/${encodeURIComponent(playerId)}/profile`),
};
