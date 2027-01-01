import { z } from "zod";
import { call } from "./client";

// Home desk (backend/app/domains/home/desk.py): one read, all derived on the server.
export const Badge = z.object({ name: z.string(), crest: z.string(), kit_primary: z.string(), kit_secondary: z.string(), kit_pattern: z.string() });
export type Badge = z.infer<typeof Badge>;
const Prep = z.object({ xi_ok: z.boolean(), keeper_ok: z.boolean(), bowlers_ok: z.boolean(), tactics_saved: z.boolean(), ready: z.boolean() });
const NextMatch = z.object({
  fixture_id: z.string(), season_id: z.string(), league_name: z.string(), stage: z.string(), round: z.number(), scheduled_at: z.string(), status: z.string(),
  side: z.enum(["home", "away"]), home_name: z.string(), away_name: z.string(), opponent_name: z.string(), opponent_id: z.string().optional(), opponent_abbr: z.string(), opponent_badge: Badge, prep: Prep,
});
const LastResult = z.object({ fixture_id: z.string(), season_id: z.string(), league_name: z.string(), opponent_name: z.string(), outcome: z.string(), my_score: z.string(), their_score: z.string(), at: z.string() });
const Attention = z.object({ key: z.string(), priority: z.number(), title: z.string(), reason: z.string(), action_label: z.string(), route: z.string(), count: z.number() });
const Overview = z.object({
  squad_size: z.number(), max_squad: z.number(), purse_available: z.number(), purse_reserved: z.number(), coins: z.number(),
  form: z.array(z.string()), active_competitions: z.number(), reputation_tier: z.string(), reputation_score: z.number(),
});
// route: where the row opens (null when it is no longer ours); player_id: set when the route is the player profile.
const Activity = z.object({ kind: z.string(), title: z.string(), detail: z.string(), at: z.string(), route: z.string().nullable(), player_id: z.string().nullable() });
const Rec = z.object({ key: z.string(), title: z.string(), reason: z.string(), action_label: z.string(), route: z.string() });
const Quick = z.object({ key: z.string(), label: z.string(), route: z.string() });
const DeskOut = z.object({
  badge: Badge, next_match: NextMatch.nullable(), last_result: LastResult.nullable(), attention: z.array(Attention), overview: Overview,
  activity: z.array(Activity), recommendations: z.array(Rec), quick_actions: z.array(Quick),
});
export type Desk = z.infer<typeof DeskOut>;
export type DeskNext = z.infer<typeof NextMatch>;

export const deskApi = { get: () => call(DeskOut, "GET", "/home/desk") };
