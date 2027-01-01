import { z } from "zod";
import { call } from "./client";

// Player careers, the retired archive and season awards (backend/app/api/careers.py, contracts/careers.py).
// Read only: the server writes every row while it records a match or completes a season.
const id = z.string();
const opt = z.string().nullable();
const AwardKind = z.enum(["potm", "season_most_runs", "season_most_wickets", "season_player"]);

export const Career = z.object({
  id, name: z.string(), role: z.string(), age: z.number(), status: z.string(), club_id: opt, retired_at: opt,
  // Career phase is a label for the engine's curve (career-phases-v1); everyone ages together (aging-calendar-v1).
  phase: z.enum(["development", "prime", "decline", "retired"]), phase_policy: z.string(), next_ageing_at: opt,
  totals: z.object({
    matches: z.number(), innings: z.number(), not_outs: z.number(), runs: z.number(), balls: z.number(), fours: z.number(), sixes: z.number(),
    fifties: z.number(), hundreds: z.number(), high_score: z.number().nullable(), high_score_not_out: z.boolean(),
    bowl_balls: z.number(), bowl_runs: z.number(), wickets: z.number(), best_wickets: z.number().nullable(), best_runs: z.number().nullable(),
    potm: z.number(), titles: z.number(),
  }),
  franchises: z.array(z.object({ club_id: id, club: opt, since: z.string(), until: opt, matches: z.number(), runs: z.number(), wickets: z.number() })),
  transfers: z.array(z.object({
    kind: z.enum(["joined", "auction", "trade", "release", "retirement"]), at: z.string(),
    from_club_id: opt, from_club: opt, to_club_id: opt, to_club: opt, price_lakh: z.number().nullable(),
  })),
  awards: z.array(z.object({ kind: AwardKind, season_id: id, fixture_id: opt, value: z.number(), at: z.string(), club: opt })),
  milestones: z.array(z.object({ kind: z.string(), fixture_id: opt, reached_at: z.string() })),
  titles: z.array(z.object({ season_id: id, club_id: id, club: z.string(), league: z.string(), season_number: z.number(), at: z.string() })),
  recent: z.array(z.object({
    fixture_id: id, played_at: z.string(), club_id: id, club: z.string(), batted: z.boolean(), runs: z.number(), balls: z.number(), out: z.boolean(),
    bowl_balls: z.number(), bowl_runs: z.number(), wickets: z.number(), potm: z.boolean(), won: z.boolean(),
  })),
});
export type Career = z.infer<typeof Career>;

export const RetiredPage = z.object({
  items: z.array(z.object({
    id, name: z.string(), role: z.string(), age: z.number(), retired_at: z.string(), last_club_id: opt, last_club: opt,
    matches: z.number(), runs: z.number(), wickets: z.number(), titles: z.number(), high_score: z.number().nullable(),
  })),
  next_before: opt,
});
export type RetiredPage = z.infer<typeof RetiredPage>;

export const SeasonAward = z.object({ kind: AwardKind, player_id: id, player: z.string(), club_id: opt, club: opt, fixture_id: opt, value: z.number() });
export type SeasonAward = z.infer<typeof SeasonAward>;

// Player form (policy form-v1, backend app/domains/players/form.py): last five eligible competitive matches,
// judged against the role, the match's scoring rate and the opposition. Public match facts only.
export const FormLabel = z.enum(["hot", "good", "neutral", "poor", "cold"]);
export type FormLabel = z.infer<typeof FormLabel>;
const FormSummary = z.object({
  policy: z.string(), label: FormLabel, label_text: z.string(), score: z.number(), trend: z.enum(["up", "down", "flat"]),
  batting: z.number().nullable(), bowling: z.number().nullable(), sample: z.number(), min_matches: z.number(),
  days_since: z.number().nullable(), reason: z.string(),
});
export type FormSummary = z.infer<typeof FormSummary>;
export const PlayerForm = FormSummary.extend({
  player_id: id, name: z.string(), role: z.string(),
  last5: z.array(z.object({
    fixture_id: id, played_at: z.string(), opponent: z.string(), won: z.boolean(), batted: z.boolean(), runs: z.number(), balls: z.number(),
    out: z.boolean(), bowl_balls: z.number(), bowl_runs: z.number(), wickets: z.number(),
    bat_score: z.number().nullable(), bowl_score: z.number().nullable(), score: z.number().nullable(),
  })),
});
export type PlayerForm = z.infer<typeof PlayerForm>;
export const ClubForm = z.object({ policy: z.string(), items: z.array(FormSummary.extend({ player_id: id })) });
export type ClubForm = z.infer<typeof ClubForm>;

export const careersApi = {
  form: (playerId: string) => call(PlayerForm, "GET", `/players/${encodeURIComponent(playerId)}/form`),
  clubForm: () => call(ClubForm, "GET", "/club/form"),
  career: (playerId: string) => call(Career, "GET", `/players/${encodeURIComponent(playerId)}/career`),
  retired: (q?: string, before?: string | null) => {
    const p = new URLSearchParams({ limit: "20" });
    if (q && q.trim().length >= 2) p.set("q", q.trim());
    if (before) p.set("before", before);
    return call(RetiredPage, "GET", `/retired-players?${p.toString()}`);
  },
  seasonAwards: (seasonId: string) => call(z.array(SeasonAward), "GET", `/seasons/${encodeURIComponent(seasonId)}/awards`),
};
