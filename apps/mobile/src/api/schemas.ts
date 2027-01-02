// Zod mirrors of the API DTOs in packages/contracts/openapi.json (the source of truth). Unknown fields
// are rejected so contract drift fails loudly instead of rendering wrong data.
import { z } from 'zod';

export const ClubOut = z.strictObject({ id: z.uuid(), name: z.string(), city: z.string(), version: z.number().int() });
export const Me = z.strictObject({ account_id: z.uuid(), status: z.string(), club: ClubOut.nullable() });
export const Wallet = z.strictObject({
  purse_available: z.number().int(),
  purse_reserved: z.number().int(),
  coins_available: z.number().int(),
  coins_reserved: z.number().int(),
  server_time: z.string(),
});
export type WalletT = z.infer<typeof Wallet>;
export type MeT = z.infer<typeof Me>;

export const ApiErrorBody = z.object({
  code: z.string(),
  message: z.string(),
  correlation_id: z.string().optional(),
  retryable: z.boolean().optional(),
  details: z.record(z.string(), z.unknown()).nullish(),
});

export const ListedPlayer = z.strictObject({
  id: z.uuid(), name: z.string(), role: z.string(), age: z.number().int(), rating: z.number().int(), potential: z.number().int(),
  batting: z.number().int(), bowling: z.number().int(), fielding: z.number().int(), pace_handling: z.number().int(),
  spin_handling: z.number().int(), power: z.number().int(), accuracy: z.number().int(), composure: z.number().int(),
});
export const Auction = z.strictObject({
  id: z.uuid(), status: z.string(), kind: z.string(), reserve_lakh: z.number().int(), current_price_lakh: z.number().int(),
  min_next_bid_lakh: z.number().int(), end_at: z.string(), server_time: z.string(), bid_count: z.number().int(),
  revision: z.number().int(), i_am_seller: z.boolean(), i_am_leading: z.boolean(), my_max_lakh: z.number().int().nullable(),
  buy_now_lakh: z.number().int().nullable(), seller_name: z.string().nullable(), player: ListedPlayer,
});
export const AuctionPage = z.strictObject({ items: z.array(Auction), next_cursor: z.string().nullable() });
export const BidOut = z.strictObject({
  auction_id: z.uuid(), status: z.string(), current_price_lakh: z.number().int(), end_at: z.string(), leading: z.boolean(),
  my_max_lakh: z.number().int(), my_escrow_lakh: z.number().int(), min_next_bid_lakh: z.number().int(), extended: z.boolean(), revision: z.number().int(),
});
export type AuctionT = z.infer<typeof Auction>;

export const Season = z.strictObject({
  id: z.uuid(), league_id: z.uuid(), league_name: z.string(), number: z.number().int(), status: z.string(), visibility: z.string(),
  capacity: z.number().int(), frequency: z.number().int(), timezone: z.string(), start_minute: z.number().int(),
  member_count: z.number().int(), seats_left: z.number().int(), commissioner_name: z.string(),
  i_am_member: z.boolean(), i_am_commissioner: z.boolean(), recruiting_deadline: z.string(),
  starts_at: z.string().nullable(), cancel_reason: z.string().nullable(), invite_expires_at: z.string().nullable(), invite_token: z.string().nullable(),
});
export const StandingRow = z.strictObject({
  rank: z.number().int(), club_id: z.uuid(), name: z.string(), played: z.number().int(), wins: z.number().int(), losses: z.number().int(),
  ties: z.number().int(), no_contests: z.number().int(), points: z.number().int(), nrr: z.number(),
  rf: z.number().int(), bf: z.number().int(), ra: z.number().int(), ba: z.number().int(),
});
export type SeasonT = z.infer<typeof Season>;

export const RosterPlayer = z.strictObject({
  id: z.uuid(), name: z.string(), role: z.string(), age: z.number().int(), rating: z.number().int(), potential: z.number().int(),
  batting: z.number().int(), bowling: z.number().int(), fielding: z.number().int(), pace_handling: z.number().int(), spin_handling: z.number().int(),
  power: z.number().int(), accuracy: z.number().int(), composure: z.number().int(), tradable: z.boolean(),
});
export const Roster = z.strictObject({ roster_version: z.number().int(), players: z.array(RosterPlayer) });
export const Lineup = z.strictObject({ roster_version: z.number().int(), xi: z.array(z.uuid()), bench: z.array(z.uuid()) });

// Median recent sale of similar players. null until enough sales exist: the UI must then say nothing, not guess.
export const TypicalPrice = z.object({ typical_lakh: z.number().int().nullable(), sample_size: z.number().int() });

// Live match view (toss part). The server decides every window; the client only counts down to window_ends_at.
export const LiveToss = z.strictObject({ winner_club_id: z.uuid(), can_choose: z.boolean(), pitch: z.string(), choice: z.string().nullable() });
export const LivePlayer = z.strictObject({ id: z.string(), name: z.string(), overs_left: z.number().int().nullish() });
export const LiveView = z.strictObject({
  fixture_id: z.uuid(), status: z.string(), over_no: z.number().int(), window_ends_at: z.string(), server_time: z.string(),
  innings: z.number().int(), my_side: z.string(),
  score: z.strictObject({ runs: z.number().int(), wickets: z.number().int(), balls: z.number().int(), target: z.number().int().nullable() }),
  bowlers: z.array(LivePlayer), batters: z.array(LivePlayer),
  impact: z.strictObject({ bench: z.array(LivePlayer), xi: z.array(LivePlayer) }).nullable(),
  my_command: z.record(z.string(), z.unknown()).nullable(),
  last_over: z.strictObject({ over_no: z.number().int(), innings: z.number().int(), outcomes: z.array(z.unknown()), score: z.string() }).nullable(),
  toss: LiveToss, winner_club_id: z.uuid().nullish(), reason: z.string().nullish(), super_overs: z.number().int().default(0),
});
export type LiveViewT = z.infer<typeof LiveView>;
export const TossOut = z.strictObject({ choice: z.string() });
export const MatchCommandOut = z.strictObject({ over_no: z.number().int(), revision: z.number().int() });
