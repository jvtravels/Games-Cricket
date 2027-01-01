import { z } from "zod";
import { call } from "./client";

// Young-talent scouting (backend/app/domains/scouting/service.py). The ceiling never reaches the client,
// only a potential range.
export const ScoutOffer = z.object({
  id: z.string(), status: z.string(), name: z.string(), role: z.string(), age: z.number(), rating: z.number(),
  batting: z.number(), bowling: z.number(), fielding: z.number(), potential_low: z.number(), potential_high: z.number(),
  price_lakh: z.number(), policy_version: z.string(), expires_in_seconds: z.number(), next_cycle_in_seconds: z.number(),
});
export type ScoutOffer = z.infer<typeof ScoutOffer>;
const ScoutOut = z.object({ offer: ScoutOffer });
const Done = z.object({ offer_id: z.string() }).passthrough();

export const scoutApi = {
  offer: () => call(ScoutOut, "GET", "/scout"),
  accept: (id: string) => call(Done, "POST", `/scout/${id}/accept`, {}, true),
  decline: (id: string) => call(Done, "POST", `/scout/${id}/decline`, {}, true),
};
