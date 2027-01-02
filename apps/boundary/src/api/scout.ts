import { z } from "zod";
import { call } from "./client";

// Weekly scouting trips, policy scout-v2 (backend/app/domains/scouting/service.py). The club picks what to
// look for, pays Coins, and gets three young prospects; it may sign one of them for Purse. The ceiling never
// reaches the client, only a potential range.
const Choice = z.object({ value: z.string(), label: z.string() });
const ScoutOptions = z.object({
  roles: z.array(z.string()),
  regions: z.array(z.string()),
  batting_hands: z.array(Choice),
  bowling_styles: z.array(Choice.extend({ roles: z.array(z.string()) })),
  focus: z.array(Choice.extend({ note: z.string() })),
});
export type ScoutOptions = z.infer<typeof ScoutOptions>;

export type ScoutCriteria = { role?: string | null; region?: string | null; batting_hand?: string | null; bowling_style?: string | null; focus?: string | null };
const CriteriaView = z.object({
  role: z.string().nullable(), region: z.string().nullable(), batting_hand: z.string().nullable(),
  bowling_style: z.string().nullable(), focus: z.string().nullable(), labels: z.array(z.string()),
});
export const ScoutProspect = z.object({
  id: z.string(), slot: z.number(), name: z.string(), role: z.string(), age: z.number(), rating: z.number(),
  batting: z.number(), bowling: z.number(), fielding: z.number(), batting_hand: z.string(),
  bowling_style: z.string().nullable(), region: z.string(), potential_low: z.number(), potential_high: z.number(),
  signed: z.boolean(),
});
export type ScoutProspect = z.infer<typeof ScoutProspect>;
export const ScoutTrip = z.object({
  id: z.string(), kind: z.enum(["weekly", "ad"]), criteria: CriteriaView, fee_coins: z.number(), sign_price_lakh: z.number(),
  policy_version: z.string(), expires_in_seconds: z.number(), open: z.boolean(), signed_prospect_id: z.string().nullable(),
  prospects: z.array(ScoutProspect),
});
export type ScoutTrip = z.infer<typeof ScoutTrip>;
export const ScoutStatus = z.object({
  policy_version: z.string(), fee_coins: z.number(), sign_price_lakh: z.number(), prospects_per_trip: z.number(),
  week_ends_in_seconds: z.number(), options: ScoutOptions, weekly_trip_available: z.boolean(),
  extra_trip: z.object({ enabled: z.boolean(), used: z.boolean(), unlocked: z.boolean(), can_watch: z.boolean() }),
  trips: z.array(ScoutTrip),
});
export type ScoutStatus = z.infer<typeof ScoutStatus>;
const TripOut = z.object({ trip: ScoutTrip });
const SignOut = z.object({ prospect_id: z.string(), player_id: z.string(), price_lakh: z.number() });

export const scoutApi = {
  status: () => call(ScoutStatus, "GET", "/scout"),
  send: (criteria: ScoutCriteria, kind: "weekly" | "ad" = "weekly") => call(TripOut, "POST", "/scout/trips", { kind, criteria }, true),
  sign: (prospectId: string) => call(SignOut, "POST", `/scout/prospects/${prospectId}/sign`, {}, true),
};
