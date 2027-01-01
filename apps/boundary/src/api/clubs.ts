import { z } from "zod";
import { call } from "./client";
import { HeadToHead } from "./friends";

// A club as any manager sees it (backend/app/domains/clubs/public.py). Never balances, transactions or account data.
const Badge = z.object({ name: z.string(), crest: z.string(), kit_primary: z.string(), kit_secondary: z.string(), kit_pattern: z.string() });
export const ClubPublic = z.object({
  id: z.string(), name: z.string(), city: z.string(), founded_at: z.string(), is_me: z.boolean(), badge: Badge,
  reputation: z.object({ score: z.number(), tier: z.string(), next_tier_at: z.number().nullable() }),
  record: z.object({ played: z.number(), wins: z.number(), ties: z.number(), titles: z.number(), runner_ups: z.number(), win_pct: z.number().nullable() }),
  trophies: z.array(z.object({ kind: z.enum(["champion", "runner_up"]), league_name: z.string(), season_number: z.number(), at: z.string() })),
  achievements: z.array(z.object({ key: z.string(), title: z.string(), earned_at: z.string().nullable() })),
  recent: z.array(z.object({ fixture_id: z.string(), at: z.string(), opponent_id: z.string(), opponent_name: z.string(), result_text: z.string().nullable(), won: z.boolean().nullable() })),
  top_players: z.array(z.object({ id: z.string(), name: z.string(), role: z.string(), age: z.number(), rating: z.number() })),
  head_to_head: HeadToHead.nullable(),
});
export type ClubPublic = z.infer<typeof ClubPublic>;

// Opposition analysis (backend/app/domains/opposition/report.py): public facts and completed matches only.
// Never the club's XI, bench, batting order, captain, keeper, plans, skills or potential, and no forecast.
const Split = z.object({ balls: z.number(), runs: z.number(), wickets: z.number(), boundaries: z.number(), dots: z.number(),
  run_rate: z.number().nullable(), balls_per_wicket: z.number().nullable() });
const OppPlayer = z.object({ id: z.string(), name: z.string(), role: z.string(), age: z.number(), rating: z.number(),
  bowling_style: z.string().nullable(), matches: z.number(), innings: z.number(), runs: z.number(), strike_rate: z.number().nullable(),
  average: z.number().nullable(), wickets: z.number(), economy: z.number().nullable(), bowl_balls: z.number(), basis: z.enum(["matches", "rating"]) });
export const OppositionReport = z.object({
  club: z.object({ id: z.string(), name: z.string(), city: z.string(), badge: Badge, is_me: z.boolean() }),
  record: ClubPublic.shape.record,
  overview: z.object({ squad_size: z.number(), average_rating: z.number().nullable(), top_five_rating: z.number().nullable(),
    roles: z.array(z.object({ role: z.string(), count: z.number() })) }),
  key_batters: z.array(OppPlayer), key_bowlers: z.array(OppPlayer),
  batting_depth: z.object({ batting_options: z.number(), strong_batting_options: z.number(), innings: z.number(), average_total: z.number().nullable(),
    early_collapses: z.number(), average_after_collapse: z.number().nullable(), early_wickets: z.number() }),
  bowling_variety: z.object({ pace: z.number(), spin: z.number(), specialists: z.number(), all_rounders: z.number(), strong_options: z.number(),
    styles: z.array(z.object({ style: z.string(), count: z.number() })) }),
  phases: z.array(z.object({ phase: z.enum(["powerplay", "middle", "death"]), label: z.string(), batting: Split, bowling: Split })),
  vs_pace: Split, vs_spin: Split,
  recent: ClubPublic.shape.recent,
  head_to_head: HeadToHead.nullable(),
  recommendations: z.array(z.object({ code: z.string(), text: z.string(), evidence: z.string() })),
  sample: z.object({ matches: z.number(), window: z.number(), advice_policy: z.string() }),
});
export type OppositionReport = z.infer<typeof OppositionReport>;
export type OppSplit = z.infer<typeof Split>;
export type OppPlayer = z.infer<typeof OppPlayer>;

export const clubsApi = {
  publicProfile: (id: string) => call(ClubPublic, "GET", `/clubs/${id}/public`),
  analysis: (id: string) => call(OppositionReport, "GET", `/clubs/${id}/analysis`),
};
