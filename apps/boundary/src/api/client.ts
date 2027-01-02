import { z } from "zod";
import { deviceTimeZone } from "./timezone";
import { cacheable, loadRead, markStale, saveRead } from "./offline";
import { friendlyMessage } from "./friendly";
import { intentKey, settleIntent } from "./intent";
import { LEGAL_VERSION } from "../legal/content";

// The web Content Security Policy forbids eval (scripts/csp.js); zod 4 would otherwise compile object parsers with new Function.
z.config({ jitless: true });

// Typed client for the Boundary API (backend/app/contracts/v1.py). The server is the only source of
// competitive truth: balances, rosters, auctions and matches are read from it, never computed here.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
// Default off: an API older than migration 0062 answers 422 to the unknown field. Turn on after the staging migration + API deploy.
const SEND_MANAGER_NAME = process.env.EXPO_PUBLIC_MANAGER_NAME === "1";
export const API_ENABLED = API_URL.length > 0;

let tokenProvider: () => Promise<string | null> = async () => null;
export const setTokenProvider = (f: () => Promise<string | null>) => { tokenProvider = f; };

export class ApiError extends Error {
  constructor(public status: number, public reason: string, message: string, public correlationId?: string) { super(message); }
}

// The free staging host sleeps when idle and takes up to a minute to wake. Reads are safe to repeat, so
// a read that can't connect (or gets a gateway error while the host starts) waits and retries, and the
// UI can say "waking up" instead of showing a failure. Writes are never retried here.
let wakers = 0;
const wakeSubs = new Set<(waking: boolean) => void>();
const setWaking = (delta: number) => { wakers = Math.max(0, wakers + delta); wakeSubs.forEach((f) => f(wakers > 0)); };
export const onWaking = (f: (waking: boolean) => void) => { wakeSubs.add(f); return () => { wakeSubs.delete(f); }; };
const WAKE_STEPS_MS = [1500, 2500, 4000, 6000, 8000, 10000, 10000, 10000, 10000];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const gateway = (s: number) => s === 502 || s === 503 || s === 504;

async function fetchWithWake(method: string, url: string, init: RequestInit): Promise<Response> {
  const readOnly = method === "GET";
  let i = 0, waking = false;
  try {
    for (;;) {
      try {
        const res = await fetch(url, init);
        if (!(readOnly && gateway(res.status)) || i >= WAKE_STEPS_MS.length) return res;
      } catch (e) {
        if (!readOnly || i >= WAKE_STEPS_MS.length) throw e;
      }
      if (!waking) { waking = true; setWaking(1); }
      await sleep(WAKE_STEPS_MS[i++]);
    }
  } finally { if (waking) setWaking(-1); }
}

export async function call<T>(schema: z.ZodType<T>, method: string, path: string, body?: unknown, idempotent = false): Promise<T> {
  if (!API_ENABLED) throw new ApiError(0, "not_configured", "The service is not configured.");
  const token = await tokenProvider();
  if (!token) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  // Same key for a manual retry of the same write (see intent.ts), a new one for a changed request.
  if (idempotent) headers["Idempotency-Key"] = intentKey(method, path, body);
  let res: Response;
  const cachedRead = () => {
    if (!cacheable(method, path)) return null;
    const hit = loadRead(path);
    const ok = hit ? schema.safeParse(hit.json) : null;
    return hit && ok?.success ? { t: hit.t, data: ok.data } : null;
  };
  // Saved copy first: someone who already has data should see it, not a waiting screen.
  const url = `${API_URL}/v1${path}`;
  const init: RequestInit = { method, headers, body: body === undefined ? undefined : JSON.stringify(body) };
  try { res = cachedRead() ? await fetch(url, init) : await fetchWithWake(method, url, init); }
  catch {
    const hit = cachedRead();
    if (hit) { markStale(hit.t); return hit.data; }
    throw new ApiError(0, "network", "Can't reach the server. Check your connection and try again.");
  }
  // A gateway error (host asleep, deploy in progress) on a read with a saved copy: show the copy, marked stale.
  if (gateway(res.status)) {
    const hit = cachedRead();
    if (hit) { markStale(hit.t); return hit.data; }
  }
  if (idempotent) settleIntent(method, path, body, res.status);
  const cid = res.headers.get("x-correlation-id") ?? undefined;
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (json ?? {}) as { reason?: string; code?: string; message?: string };
    throw new ApiError(res.status, e.reason ?? e.code ?? "error", friendlyMessage(res.status, e.message), cid);
  }
  const out = schema.parse(json);
  if (cacheable(method, path)) saveRead(path, json);
  return out;
}

// rename_allowed: a moderator renamed the club and the owner may choose a new name once (POST /clubs/me/name).
// country: ISO alpha-2 home country (overseas-v1), null until the manager picks it; optional for older saved copies.
const Club = z.object({ id: z.string(), name: z.string(), city: z.string(), version: z.number(), country: z.string().nullable().optional(), rename_allowed: z.boolean().optional(), manager_name: z.string().nullable().optional() });
// Guest inactivity release (guest-release-v1): the release date for a returning guest, or that the club was released.
export const GuestNotice = z.object({ state: z.enum(["warning", "released"]), message: z.string(), club_name: z.string(), release_at: z.string().nullable(), released_at: z.string().nullable() });
// age_confirmed is optional so an offline copy saved by an older build (or an older server) still parses.
export const Me = z.object({ account_id: z.string(), status: z.string(), club: Club.nullable(), guest_notice: GuestNotice.nullable().optional(), age_confirmed: z.boolean().optional(), country: z.string().nullable().optional(), currency: z.string().nullable().optional(), legal_accepted: z.boolean().optional() });
export const Region = z.object({ country: z.string(), currency: z.string() });
export const AgeConfirmation = z.object({ age_confirmed_at: z.string(), age_policy: z.string() });
export const Wallet = z.object({ purse_available: z.number(), purse_reserved: z.number(), coins_available: z.number(), coins_reserved: z.number(), server_time: z.string() });
const Player = z.object({
  id: z.string(), name: z.string(), role: z.string(), age: z.number(), rating: z.number(), potential: z.number(),
  batting: z.number(), bowling: z.number(), fielding: z.number(), pace_handling: z.number(), spin_handling: z.number(),
  power: z.number(), accuracy: z.number(), composure: z.number(), tradable: z.boolean(),
  nationality: z.string().nullable().optional(),
});
export const Roster = z.object({ roster_version: z.number(), players: z.array(Player) });
export const Lineup = z.object({ roster_version: z.number(), xi: z.array(z.string()), bench: z.array(z.string()) });


// Batting hand and bowling type: display and search only, no match engine reads them.
export const BOWL_STYLES = ["right_arm_fast", "left_arm_fast", "right_arm_medium", "off_spin", "leg_spin", "left_arm_orthodox", "left_arm_wrist"] as const;
export type BowlStyle = (typeof BOWL_STYLES)[number];
export const SPEC_CODES = ["opener", "powerplay_aggressor", "anchor", "middle_order", "spin_specialist", "pace_specialist", "finisher", "keeper_batter",
  "new_ball", "swing", "strike", "fast", "controller", "attacking_spinner", "economical", "death",
  "batting_all_rounder", "bowling_all_rounder", "pace_bowling_all_rounder", "spin_bowling_all_rounder"] as const;
export type SpecCode = (typeof SPEC_CODES)[number];
const Listed = z.object({ id: z.string(), name: z.string(), role: z.string(), age: z.number(), rating: z.number(), potential: z.number(), batting: z.number(), bowling: z.number(), fielding: z.number(), pace_handling: z.number(), spin_handling: z.number(), power: z.number(), accuracy: z.number(), composure: z.number(),
  bat_hand: z.enum(["left", "right"]), bowl_style: z.enum(BOWL_STYLES).nullable(),
  specialisations: z.array(z.enum(SPEC_CODES)), nationality: z.string().nullable().optional() });
export const Auction = z.object({
  id: z.string(), status: z.string(), kind: z.string(), reserve_lakh: z.number(), current_price_lakh: z.number(), min_next_bid_lakh: z.number(),
  end_at: z.string(), server_time: z.string(), bid_count: z.number(), revision: z.number(), i_am_seller: z.boolean(), i_am_leading: z.boolean(),
  my_max_lakh: z.number().nullable(), buy_now_lakh: z.number().nullable(), seller_name: z.string().nullable(), player: Listed,
  is_system: z.boolean().default(false), watched: z.boolean().default(false), my_state: z.string().nullable().default(null), listed_at: z.string().nullable().default(null),
});
export const AuctionPage = z.object({ items: z.array(Auction), next_cursor: z.string().nullable(), needs: z.array(z.string()).nullable().default(null) });
export const WatchedAuction = Auction.extend({ ending_alert: z.boolean().default(true) });
export type MarketCriteria = {
  role?: string; age_min?: number; age_max?: number; rating_min?: number; rating_max?: number; potential_min?: number; potential_max?: number;
  price_min?: number; price_max?: number; batting_min?: number; bowling_min?: number; fielding_min?: number; power_min?: number; accuracy_min?: number;
  composure_min?: number; pace_handling_min?: number; spin_handling_min?: number;
  bat_hand?: "left" | "right"; bowl_style?: BowlStyle | "pace" | "spin";
  status?: "all" | "ending_soon" | "watched" | "leading"; source?: "all" | "peer" | "system"; fit?: boolean;
  sort?: "ending" | "price_asc" | "rating_desc" | "potential_desc" | "age_asc" | "fit" | "recent";
};
// Lenient field: the server sends null for unset fields; a value of the wrong shape is dropped rather than
// failing the whole list, so one odd saved search can still be opened (it just loses that filter).
const soft = <T extends z.ZodType>(t: T) => t.nullish().catch(undefined).transform((v) => v ?? undefined);
const n = soft(z.number().int());
const CriteriaShape = z.object({
  role: soft(z.string()), age_min: n, age_max: n, rating_min: n, rating_max: n, potential_min: n, potential_max: n, price_min: n, price_max: n,
  batting_min: n, bowling_min: n, fielding_min: n, power_min: n, accuracy_min: n, composure_min: n, pace_handling_min: n, spin_handling_min: n,
  status: soft(z.enum(["all", "ending_soon", "watched", "leading"])),
  source: soft(z.enum(["all", "peer", "system"])),
  fit: soft(z.boolean()),
  sort: soft(z.enum(["ending", "price_asc", "rating_desc", "potential_desc", "age_asc", "fit", "recent"])),
});
/** Saved-search criteria (backend app/contracts/market.py MarketCriteria), with unset fields removed. */
export const MarketCriteria: z.ZodType<MarketCriteria> = z.unknown()
  .transform((v) => { const r = CriteriaShape.safeParse(v && typeof v === "object" ? v : {}); return r.success ? r.data : {}; })
  .transform((o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as MarketCriteria);
export const SavedSearch = z.object({ id: z.string(), name: z.string(), criteria: MarketCriteria, new_count: z.number(), match_count: z.number(), created_at: z.string(), last_seen_at: z.string() });
export type SavedSearch = z.infer<typeof SavedSearch>;
const Watch = z.object({ auction_id: z.string(), watched: z.boolean(), ending_alert: z.boolean().default(false) });
export const Bid = z.object({ auction_id: z.string(), status: z.string(), current_price_lakh: z.number(), end_at: z.string(), leading: z.boolean(), my_max_lakh: z.number(), my_escrow_lakh: z.number(), min_next_bid_lakh: z.number(), extended: z.boolean(), revision: z.number() });
export const BowlPhases = z.object({ powerplay: z.array(z.string()).default([]), middle: z.array(z.string()).default([]), death: z.array(z.string()).default([]) });
export type BowlPhases = z.infer<typeof BowlPhases>;
export const SuperOverPicks = z.object({ batters: z.array(z.string()).default([]), bowler: z.string().nullable().default(null) });
export type SuperOverPicks = z.infer<typeof SuperOverPicks>;
export const Tactics = z.object({
  captain_id: z.string().nullable().optional(), vice_id: z.string().nullable().optional(), keeper_id: z.string().nullable().optional(),
  bat_plan: z.string(), bowl_plan: z.string(), impact_plan: z.string(), auto_impact_active: z.boolean().default(false), version: z.number(), captain_effect: z.boolean(),
  // Preferred bowlers per phase; saved always, used in matches only while bowling_plan_active (server flag).
  bowl_phases: BowlPhases.default({ powerplay: [], middle: [], death: [] }), bowling_plan_active: z.boolean().default(false),
  // Super Over picks (engine v8): saved always, used in playoff ties only while super_over_active.
  super_over: SuperOverPicks.default({ batters: [], bowler: null }), super_over_active: z.boolean().default(false),
});
export const Season = z.object({
  id: z.string(), league_id: z.string(), league_name: z.string(), number: z.number(), status: z.string(), visibility: z.string(), capacity: z.number(), frequency: z.number(),
  timezone: z.string(), start_minute: z.number(), member_count: z.number(), seats_left: z.number(), commissioner_name: z.string(), i_am_member: z.boolean(), i_am_commissioner: z.boolean(),
  recruiting_deadline: z.string(), starts_at: z.string().nullable(), cancel_reason: z.string().nullable(), invite_expires_at: z.string().nullable(), invite_token: z.string().nullable(), hosted: z.boolean().default(false), joined_names: z.array(z.string()).default([]),
});
export const Fixture = z.object({
  id: z.string(), season_id: z.string(), stage: z.string(), round: z.number(), home_club_id: z.string(), away_club_id: z.string(), home_name: z.string(), away_name: z.string(),
  scheduled_at: z.string(), status: z.string(), pitch: z.enum(["balanced", "pace", "spin"]).nullable().optional(), home_score: z.string().nullable().optional(), away_score: z.string().nullable().optional(), winner_club_id: z.string().nullable().optional(), result_text: z.string().nullable().optional(),
});
// Badges are optional so calendar data saved offline before they existed still parses.
const FixtureBadge = z.object({ name: z.string(), crest: z.string(), kit_primary: z.string(), kit_secondary: z.string(), kit_pattern: z.string() });
// Recent sales: median plus the middle-half range of recent comparable sales (server: market/auctions.typical_price).
export const TypicalPrice = z.object({ typical_lakh: z.number().nullable(), low_lakh: z.number().nullable().optional(), high_lakh: z.number().nullable().optional(), confidence: z.enum(["none", "low", "normal"]).optional(), sample_size: z.number(), window_days: z.number().optional() });
export type TypicalPrice = z.infer<typeof TypicalPrice>;
export const PlayerHistory = z.object({ player_id: z.string(), name: z.string(), events: z.array(z.object({ kind: z.string(), label: z.string(), at: z.string(), club_name: z.string().nullable(), price_lakh: z.number().nullable() })) });
export type PlayerHistory = z.infer<typeof PlayerHistory>;
export const WalletTx = z.object({ id: z.string(), at: z.string(), currency: z.enum(["purse", "coins"]), source: z.string(), label: z.string(), available_delta: z.number(), reserved_delta: z.number(), ref: z.string().nullable() });
export type WalletTx = z.infer<typeof WalletTx>;
export const WalletTxPage = z.object({ items: z.array(WalletTx), next_cursor: z.string().nullable() });
export const CalendarItem = Fixture.extend({ league_name: z.string(), home_badge: FixtureBadge.optional(), away_badge: FixtureBadge.optional() });
export const Standing = z.object({ rank: z.number(), club_id: z.string(), name: z.string(), played: z.number(), wins: z.number(), losses: z.number(), ties: z.number(), no_contests: z.number(), points: z.number(), nrr: z.number(), rf: z.number(), bf: z.number(), ra: z.number(), ba: z.number() });
/** The plan this club locked for the current over (backend match_commands.command). Unknown keys dropped. */
const softStr = z.string().nullish().catch(undefined);
export const MyCommand = z.object({
  over_no: z.number().optional().catch(undefined), intent: softStr, bowler: softStr, next_batter: softStr,
  impact: z.object({ incoming: z.string(), outgoing: z.string() }).nullish().catch(undefined),
}).transform((o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as { over_no?: number; intent?: string | null; bowler?: string | null; next_batter?: string | null; impact?: { incoming: string; outgoing: string } | null });
export type MyCommand = z.infer<typeof MyCommand>;
/** Public match feed (backend MatchFeed): built only from overs already played. Never an approach, plan or seed. */
export const MatchFeed = z.object({
  scoreboard: z.object({
    innings: z.array(z.object({ batting_club_id: z.string(), runs: z.number(), wickets: z.number(), balls: z.number() })),
    target: z.number().nullable(), run_rate: z.number().nullable(), runs_needed: z.number().nullable(),
    balls_left: z.number().nullable(), required_rate: z.number().nullable(),
  }),
  crease: z.array(z.object({ id: z.string(), name: z.string(), on_strike: z.boolean(), runs: z.number(), balls: z.number(), fours: z.number(), sixes: z.number() })),
  partnership: z.object({ runs: z.number(), balls: z.number() }).nullable(),
  bowler: z.object({ id: z.string(), name: z.string(), overs: z.string(), runs: z.number(), wickets: z.number(), economy: z.number().nullable() }).nullable(),
  recent_overs: z.array(z.object({ innings: z.number(), over: z.number(), bowler: z.string(), outcomes: z.array(z.string()), score: z.string() })),
  commentary: z.array(z.object({ seq: z.number(), innings: z.number(), over: z.string(), kind: z.string(), outcome: z.string(), text: z.string(), score: z.string() })),
  timeline: z.array(z.object({ seq: z.number(), innings: z.number(), over: z.string(), kind: z.string(), club_id: z.string(), text: z.string() })),
  last_seq: z.number(),
});
export type MatchFeed = z.infer<typeof MatchFeed>;
export type FeedBall = MatchFeed["commentary"][number];
export const LiveAlert = z.object({ kind: z.string(), level: z.enum(["high", "info"]).catch("info"), text: z.string() });
export type LiveAlert = z.infer<typeof LiveAlert>;
/** Spectator view (GET /fixtures/{id}/watch): the public score and feed only, no tactical control. */
export const MatchWatch = z.object({
  fixture_id: z.string(), status: z.string(), over_no: z.number(), window_ends_at: z.string(), server_time: z.string(), innings: z.number(),
  home_club_id: z.string(), away_club_id: z.string(),
  toss: z.object({ winner_club_id: z.string(), pitch: z.string(), choice: z.string().nullable() }),
  feed: MatchFeed,
  winner_club_id: z.string().nullable().optional(), reason: z.string().nullable().optional(), super_overs: z.number().optional(),
});
export type MatchWatch = z.infer<typeof MatchWatch>;
const LivePlayer = z.object({ id: z.string(), name: z.string(), overs_left: z.number().nullable().optional(), part_time: z.boolean().default(false), specialisations: z.array(z.enum(SPEC_CODES)).default([]) });
export const Live = z.object({
  fixture_id: z.string(), status: z.string(), over_no: z.number(), window_ends_at: z.string(), server_time: z.string(), innings: z.number(), my_side: z.string(),
  score: z.object({ runs: z.number(), wickets: z.number(), balls: z.number(), target: z.number().nullable() }),
  bowlers: z.array(LivePlayer), batters: z.array(LivePlayer),
  impact: z.object({ bench: z.array(LivePlayer), xi: z.array(LivePlayer) }).nullable(),
  my_command: MyCommand.nullable().catch(null),
  /** The viewer's own playbook in this match and its latest actions (never the opponent's). */
  my_playbook: z.object({ name: z.string(), actions: z.array(z.object({ innings: z.number(), over: z.number(), when: z.string(), do: z.string() })) }).nullish().catch(null),
  last_over: z.object({ over_no: z.number(), innings: z.number(), outcomes: z.array(z.unknown()), score: z.string() }).nullable(),
  toss: z.object({ winner_club_id: z.string(), can_choose: z.boolean(), pitch: z.string(), choice: z.string().nullable() }),
  winner_club_id: z.string().nullable().optional(), reason: z.string().nullable().optional(), super_overs: z.number().optional(),
  impact_player: z.boolean().default(true),
  feed: MatchFeed.nullish().catch(null),
  alerts: z.array(LiveAlert).default([]).catch([]),
});
export const Inbox = z.object({ unread: z.number(), last_read_seq: z.number(), items: z.array(z.object({ seq: z.number(), kind: z.string(), title: z.string(), body: z.string(), group: z.enum(["needs_you", "news"]).default("news"), category: z.string().nullable().optional(), resource_id: z.string().nullable().optional(), data: z.record(z.string(), z.unknown()), created_at: z.string() })) });
export const NotificationPrefs = z.object({ match_reminder: z.boolean(), match_result: z.boolean(), support_reply: z.boolean(), social: z.boolean(), lineup: z.boolean() });
export type NotificationPrefs = z.infer<typeof NotificationPrefs>;

export const NameCheck = z.object({ available: z.boolean(), reason: z.enum(["ok", "taken", "invalid"]), message: z.string(), suggestions: z.array(z.string()) });
export type NameCheck = z.infer<typeof NameCheck>;
export type Me = z.infer<typeof Me>;
export type GuestNotice = z.infer<typeof GuestNotice>;
export type Wallet = z.infer<typeof Wallet>;
export type Roster = z.infer<typeof Roster>;
export type Lineup = z.infer<typeof Lineup>;
export type Auction = z.infer<typeof Auction>;
export type Bid = z.infer<typeof Bid>;
export type Tactics = z.infer<typeof Tactics>;
export type Season = z.infer<typeof Season>;
export type Fixture = z.infer<typeof Fixture>;
export const Pitch = z.enum(["balanced", "pace", "spin"]);
export type Pitch = z.infer<typeof Pitch>;
export const ConditionsRules = z.object({
  pitches: z.array(z.object({ key: Pitch, name: z.string(), summary: z.string(), effects: z.array(z.string()) })),
  toss: z.array(z.string()), surface_note: z.string(), assignment_note: z.string(), assigned_before_kickoff: z.boolean(),
});
export type ConditionsRules = z.infer<typeof ConditionsRules>;
export type CalendarItem = z.infer<typeof CalendarItem>;
export type Standing = z.infer<typeof Standing>;
export type Live = z.infer<typeof Live>;
export type Inbox = z.infer<typeof Inbox>;

const q = (o: Record<string, string | number | undefined>) => { const p = Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&"); return p ? `?${p}` : ""; };

export const api = {
  me: () => call(Me, "GET", "/me"),
  /** Minimum age 13+: records the sign-up tick once on the server (repeats return the first record). */
  confirmAge: () => call(AgeConfirmation, "POST", "/me/age-confirmation", { minimum_age: 13, confirmed: true, legal_version: LEGAL_VERSION }),
  nameCheck: (name: string) => call(NameCheck, "GET", `/clubs/name-check${q({ name })}`),
  createClub: (name: string, city: string, country?: string | null, managerName?: string | null) => call(Club, "POST", "/clubs", { name, city, ...(country ? { country } : {}), ...(managerName && SEND_MANAGER_NAME ? { manager_name: managerName } : {}) }, true),
  setRegion: (country: string, currency: string) => call(Region, "PUT", "/me/region", { country, currency }),
  /** Every country a club can call home (ISO 3166-1 alpha-2). */
  countries: () => call(z.array(z.object({ code: z.string(), name: z.string() })), "GET", "/countries"),
  /** Pick the club's home country once (permanent). */
  putCountry: (country: string) => call(z.object({ country: z.string(), version: z.string() }), "PUT", "/club/country", { country }, true),
  wallet: () => call(Wallet, "GET", "/wallet"),
  roster: () => call(Roster, "GET", "/club/roster"),
  lineup: () => call(Lineup, "GET", "/club/lineup"),
  putLineup: (expected_roster_version: number, xi: string[], bench: string[]) => call(Lineup, "PUT", "/club/lineup", { expected_roster_version, xi, bench }, true),
  tactics: () => call(Tactics, "GET", "/club/tactics"),
  /** keeper_id and bowl_phases: leave out to keep what is saved. */
  putTactics: (t: { expected_version: number; captain_id?: string | null; vice_id?: string | null; keeper_id?: string | null; bowl_phases?: BowlPhases; super_over?: SuperOverPicks; bat_plan: string; bowl_plan: string; impact_plan: string }) => call(Tactics, "PUT", "/club/tactics", t, true),
  auctions: (o: MarketCriteria & { cursor?: string; limit?: number } = {}) => call(AuctionPage, "GET", `/market/auctions${q(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "boolean" ? String(v) : v])))}`),
  watch: (id: string, endingAlert = true) => call(Watch, "PUT", `/market/auctions/${id}/watch`, { ending_alert: endingAlert }, true),
  unwatch: (id: string) => call(Watch, "DELETE", `/market/auctions/${id}/watch`, undefined, true),
  watchlist: () => call(z.array(WatchedAuction), "GET", "/me/watchlist"),
  savedSearches: () => call(z.array(SavedSearch), "GET", "/me/saved-searches"),
  saveSearch: (name: string, criteria: MarketCriteria) => call(SavedSearch, "POST", "/me/saved-searches", { name, criteria }, true),
  deleteSearch: (id: string) => call(z.array(SavedSearch), "DELETE", `/me/saved-searches/${id}`, undefined, true),
  searchSeen: (id: string) => call(SavedSearch, "POST", `/me/saved-searches/${id}/seen`, {}, true),
  auction: (id: string) => call(Auction, "GET", `/market/auctions/${id}`),
  myBids: () => call(z.array(Auction), "GET", "/me/bids"),
  myListings: () => call(z.array(Auction), "GET", "/me/listings"),
  bid: (id: string, max_lakh: number) => call(Bid, "POST", `/market/auctions/${id}/bids`, { max_lakh }, true),
  buyNow: (id: string) => call(Auction, "POST", `/market/auctions/${id}/buy-now`, {}, true),
  typicalPrice: (playerId: string) => call(TypicalPrice, "GET", `/market/typical-price?player_id=${encodeURIComponent(playerId)}`),
  walletTx: (q: { currency?: "purse" | "coins"; cursor?: string | null; limit?: number }) => call(WalletTxPage, "GET", `/wallet/transactions?limit=${q.limit ?? 20}${q.currency ? `&currency=${q.currency}` : ""}${q.cursor ? `&cursor=${encodeURIComponent(q.cursor)}` : ""}`),
  playerHistory: (playerId: string) => call(PlayerHistory, "GET", `/players/${encodeURIComponent(playerId)}/history`),
  listPlayer: (l: { player_id: string; reserve_lakh: number; duration_hours: number; buy_now_lakh?: number | null }) => call(Auction, "POST", "/market/auctions", l, true),
  cancelListing: (id: string) => call(Auction, "POST", `/market/auctions/${id}/cancel`, {}, true),
  releasePlayer: (id: string) => call(z.object({ player_id: z.string(), roster_version: z.number() }), "POST", `/club/players/${id}/release`, { confirm: true }, true),
  discoverLeagues: () => call(z.array(Season), "GET", "/leagues/discover?limit=50"),
  myLeagues: () => call(z.array(Season), "GET", "/me/leagues"),
  season: (id: string) => call(Season, "GET", `/seasons/${id}`),
  joinSeason: (id: string) => call(Season, "POST", `/seasons/${id}/join`, {}, true),
  leaveSeason: (id: string) => call(z.object({ season_id: z.string(), status: z.string() }), "POST", `/seasons/${id}/leave`, {}, true),
  fixtures: (id: string) => call(z.array(Fixture), "GET", `/seasons/${id}/fixtures`),
  conditions: () => call(ConditionsRules, "GET", "/rules/conditions"),
  calendar: () => call(z.array(CalendarItem), "GET", "/me/calendar"),
  standings: (id: string) => call(z.array(Standing), "GET", `/seasons/${id}/standings`),
  live: (fixtureId: string, since = 0) => call(Live, "GET", `/fixtures/${fixtureId}/live${q({ since: since || undefined })}`),
  watchMatch: (fixtureId: string, since = 0) => call(MatchWatch, "GET", `/fixtures/${fixtureId}/watch${q({ since: since || undefined })}`),
  toss: (fixtureId: string, choice: "bat" | "field") => call(z.object({ choice: z.string() }), "POST", `/fixtures/${fixtureId}/toss`, { choice }, true),
  command: (fixtureId: string, c: { over_no: number; intent?: string | null; bowler?: string | null; next_batter?: string | null }) => call(z.object({ over_no: z.number(), revision: z.number() }), "POST", `/fixtures/${fixtureId}/commands`, c, true),
  inbox: () => call(Inbox, "GET", "/inbox"),
};

// Support reports, screen 48 (backend/app/contracts/support.py). A player reads only their own reports.
export const SUPPORT_CATEGORIES = ["bug", "player_conduct", "offensive_name", "account", "payment_question", "other"] as const;
export const SupportCategory = z.enum(SUPPORT_CATEGORIES);
export type SupportCategory = z.infer<typeof SupportCategory>;
export const SUPPORT_MESSAGE_MIN = 10;
export const SUPPORT_MESSAGE_MAX = 2000;
export const SupportReport = z.object({
  id: z.string(), category: SupportCategory, message: z.string(),
  fixture_id: z.string().nullable(), subject_club_id: z.string().nullable(), subject_league_id: z.string().nullable().optional(),
  status: z.enum(["open", "resolved"]), created_at: z.string(), resolved_at: z.string().nullable(),
});
export type SupportReport = z.infer<typeof SupportReport>;
export const SupportReportList = z.object({ items: z.array(SupportReport) });
export type NewSupportReport = { category: SupportCategory; message: string; fixture_id?: string; subject_club_id?: string; subject_league_id?: string };
export const supportApi = {
  mine: () => call(SupportReportList, "GET", "/support/reports/mine"),
  create: (r: NewSupportReport) => call(SupportReport, "POST", "/support/reports", r, true),
};
/** After a moderator renamed the club, the owner may choose a new name once (409 otherwise). */
export const renameClubAfterModeration = (name: string) =>
  call(z.object({ id: z.string(), name: z.string(), city: z.string(), version: z.number(), rename_allowed: z.boolean() }), "POST", "/clubs/me/name", { name }, true);

// Leagues: creation, invites, members, bracket (backend/app/contracts/v1.py)
export const SeasonMember = z.object({ club_id: z.string(), name: z.string(), city: z.string(), is_commissioner: z.boolean(), is_host: z.boolean().default(false) });
export const BracketItem = z.object({
  id: z.string(), stage: z.string(), round: z.number(), status: z.string(), scheduled_at: z.string(), home_club_id: z.string(), away_club_id: z.string(),
  home_name: z.string(), away_name: z.string(), winner_club_id: z.string().nullable(), outcome: z.string().nullable(),
});
export type SeasonMember = z.infer<typeof SeasonMember>;
export type BracketItem = z.infer<typeof BracketItem>;
export const Scorecard = z.object({
  fixture_id: z.string(), winner_club_id: z.string().nullable(), reason: z.string().nullable(),
  innings: z.array(z.object({
    batting_club_id: z.string(), runs: z.number(), wickets: z.number(), balls: z.number(), extras: z.number(),
    batters: z.array(z.object({ id: z.string(), name: z.string(), runs: z.number(), balls: z.number(), fours: z.number(), sixes: z.number(), out: z.boolean(), dismissal: z.string().nullable().optional() })),
    bowlers: z.array(z.object({ id: z.string(), name: z.string(), balls: z.number(), runs: z.number(), wickets: z.number() })),
  })),
  // Engine v8 records every Super Over ball; older matches give an empty list.
  super_overs: z.array(z.object({ round: z.number(), batting_club_id: z.string(), runs: z.number(), wickets: z.number(), balls: z.number(), bowler: z.string().nullable(), batters: z.array(z.string()), outcomes: z.array(z.unknown()) })).default([]),
});
export type Scorecard = z.infer<typeof Scorecard>;

// Post-match analysis (spec 18, backend/app/domains/match/analysis.py, policy analysis-v1). Read-only, derived on
// the server from the stored result; only the two clubs may read it, and each sees only its own instructions.
const aN = z.number(); const aNn = z.number().nullable(); const aS = z.string(); const aSn = z.string().nullable();
export const AnInnings = z.object({
  batting_club_id: aS, runs: aN, wickets: aN, balls: aN, overs: aS, run_rate: aNn, target: aNn, extras: aN,
  extras_detail: z.object({ wides: aN, no_balls: aN, byes: aN, leg_byes: aN }).nullable(),
  batters: z.array(z.object({ id: aS, name: aS, runs: aN, balls: aN, fours: aN, sixes: aN, strike_rate: aNn, out: z.boolean(), dismissal: aSn, bowler: aSn })),
  did_not_bat: z.array(aS),
  bowlers: z.array(z.object({ id: aS, name: aS, balls: aN, overs: aS, runs: aN, wickets: aN, economy: aNn, dots: aNn, wides: aNn, no_balls: aNn })),
  phases: z.array(z.object({ phase: z.enum(["powerplay", "middle", "death"]), runs: aN, wickets: aN, balls: aN, boundaries: aN, dots: aN, run_rate: aNn })),
  fall_of_wickets: z.array(z.object({ wicket: aN, runs: aN, over: aS, player: aS, dismissal: aS, bowler: aSn, phase: aS, needed: aNn.optional(), balls_left: aNn.optional() })),
  partnerships: z.array(z.object({ wicket: aN, batters: z.array(aS), runs: aN, balls: aN, unbroken: z.boolean() })),
  progression: z.array(z.object({ over: aN, bowler: aS, runs: aN, wickets: aN, total: aN, total_wickets: aN, run_rate: aNn, required_rate: aNn })),
});
const AnRecord = z.object({ matches: aN, runs_per_innings: aNn, strike_rate: aNn, wickets_per_match: aN, economy: aNn });
export const MatchAnalysis = z.object({
  fixture_id: aS, policy: aS, detail: z.enum(["full", "totals"]), home_club_id: aS, away_club_id: aS, home_name: aS, away_name: aS,
  summary: z.object({
    winner_club_id: aSn, outcome: aS, result: aSn,
    scores: z.array(z.object({ club_id: aS, name: aS, score: aS, overs: aS })),
    decisive: z.array(z.object({ club_id: aS, name: aS, top_batter: z.object({ id: aS, name: aS, runs: aN, balls: aN }).nullable(), top_bowler: z.object({ id: aS, name: aS, wickets: aN, runs: aN, overs: aS }).nullable() })),
    player_of_the_match: z.object({ id: aS, name: aS, club_id: aS, score: aN, rubric: aS, rule: aS }).nullable(),
  }),
  innings: z.array(AnInnings),
  turning_points: z.array(z.object({ innings: aN, over: aN, batting: aS, batting_club_id: aS, bowler: aS, runs: aN, wickets: aN, score: aS, required_before: aNn, required_after: aNn })),
  turning_rule: aS,
  tactics: z.object({
    overs: z.array(z.object({ innings: aN, over: aN, role: z.enum(["bat", "bowl"]), intent: aS, bowler: aSn, runs: aN, wickets: aN })),
    by_intent: z.array(z.object({ role: z.enum(["bat", "bowl"]), intent: aS, overs: aN, runs: aN, wickets: aN, runs_per_over: aN })),
    impact: z.array(z.object({ incoming: aSn, outgoing: aSn })), playbook_actions: aN,
  }),
  players: z.array(z.object({
    id: aS, name: aS, role: aSn, batted: z.boolean(), runs: aN, balls: aN, strike_rate: aNn, out: z.boolean(), bowl_balls: aN, bowl_overs: aS, bowl_runs: aN, wickets: aN, economy: aNn,
    impact_score: aN, potm: z.boolean(), before: AnRecord.nullable(),
  })),
  phase_edges: z.array(z.object({ phase: aS, you: z.record(z.string(), aN), them: z.record(z.string(), aN), run_margin: aN, wicket_margin: aN })),
});
export type MatchAnalysis = z.infer<typeof MatchAnalysis>;
export type AnInnings = z.infer<typeof AnInnings>;
export const MatchHistoryItem = CalendarItem.extend({ analysis: z.enum(["full", "totals", "none"]) });
export type MatchHistoryItem = z.infer<typeof MatchHistoryItem>;

export const leagueApi = {
  scorecard: (fixtureId: string) => call(Scorecard, "GET", `/fixtures/${fixtureId}/scorecard`),
  analysis: (fixtureId: string) => call(MatchAnalysis, "GET", `/fixtures/${fixtureId}/analysis`),
  myMatches: (before?: string) => call(z.array(MatchHistoryItem), "GET", `/me/matches${before ? `?before=${encodeURIComponent(before)}` : ""}`),
  createLeague: (b: { name: string; visibility: "public" | "private"; capacity: number; frequency: number; timezone: string; start_minute: number; impact_player?: boolean }) => call(Season, "POST", "/leagues", b, true),
  playNow: () => call(Season, "POST", "/leagues/play-now", { timezone: deviceTimeZone("UTC") }, true),
  joinInvite: (token: string) => call(Season, "POST", "/seasons/join-invite", { token: token.trim() }, true),
  members: (id: string) => call(z.array(SeasonMember), "GET", `/seasons/${id}/members`),
  bracket: (id: string) => call(z.array(BracketItem), "GET", `/seasons/${id}/bracket`),
  impactCommand: (fixtureId: string, c: { over_no: number; intent?: string | null; bowler?: string | null; next_batter?: string | null; impact?: { incoming: string; outgoing: string } | null }) =>
    call(z.object({ over_no: z.number(), revision: z.number() }), "POST", `/fixtures/${fixtureId}/commands`, Object.fromEntries(Object.entries(c).filter(([, v]) => v != null)), true),
};

// ---- Trades (backend/app/contracts/v1.py TradeOut, NewTradeOffer, CounterTrade) ----
// give/get are always from the proposer's side: "give" leaves the proposer's club, "get" leaves the recipient's.
export const TradeStatus = z.enum(["open", "accepted", "declined", "cancelled", "countered", "expired"]);
export const Trade = z.object({
  id: z.string(), status: z.string(), direction: z.enum(["sent", "received"]), other_club_id: z.string(), other_club_name: z.string(),
  topup_lakh: z.number(), fee_lakh: z.number(), counter_of: z.string().nullable(), expires_at: z.string(), created_at: z.string(),
  give: z.array(Listed), get: z.array(Listed),
});
export const ClubHit = z.object({ id: z.string(), name: z.string(), city: z.string() });
export type Trade = z.infer<typeof Trade>;
export type ClubHit = z.infer<typeof ClubHit>;
export type TradeTerms = { give_player_ids: string[]; get_player_ids: string[]; topup_lakh: number };
export const tradesApi = {
  list: () => call(z.array(Trade), "GET", "/trades"),
  get: (id: string) => call(Trade, "GET", `/trades/${id}`),
  offer: (b: TradeTerms & { to_club_id: string }) => call(Trade, "POST", "/trades", b, true),
  accept: (id: string) => call(Trade, "POST", `/trades/${id}/accept`, {}, true),
  decline: (id: string) => call(Trade, "POST", `/trades/${id}/decline`, {}, true),
  cancel: (id: string) => call(Trade, "POST", `/trades/${id}/cancel`, {}, true),
  counter: (id: string, b: TradeTerms) => call(Trade, "POST", `/trades/${id}/counter`, b, true),
  clubPlayers: (clubId: string) => call(z.array(Player), "GET", `/clubs/${clubId}/players`),
  searchClubs: (qs: string) => call(z.array(ClubHit), "GET", `/clubs/search?q=${encodeURIComponent(qs)}`),
};
// ---- end Trades ----
