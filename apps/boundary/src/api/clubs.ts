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

export const clubsApi = {
  publicProfile: (id: string) => call(ClubPublic, "GET", `/clubs/${id}/public`),
};
