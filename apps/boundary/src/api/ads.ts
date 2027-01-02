import { z } from "zod";
import { call } from "./client";

// Rewarded video (backend/app/domains/ads/rewards.py). The server fixes the reward, verifies the
// ad network's callback and posts the ledger entry. The client only asks for an offer and plays it.
const CurrencyStatus = z.object({
  amount: z.number(), placements: z.array(z.string()), used_today: z.number(), per_day: z.number(),
  used_cycle: z.number(), per_cycle: z.number(), available: z.boolean(),
});
// Ad integrity (adint-v1): whether this club can earn from videos at all, and why not. Optional so an older server
// still parses. "test" mode means test ad units only; anything outside production is test.
export const AdsStatus = z.object({
  policy_version: z.string(), wait_seconds: z.number(), purse: CurrencyStatus, coins: CurrencyStatus,
  mode: z.enum(["test", "live"]).optional(), eligible: z.boolean().optional(),
  ineligible_reason: z.string().nullable().optional(), ineligible_message: z.string().nullable().optional(),
  paused: z.boolean().optional(),
  // consent-v1: personalised only for a confirmed adult who opted in; the provider must ask for non-personalised ads otherwise
  personalized: z.boolean().optional(),
});
export type AdsStatus = z.infer<typeof AdsStatus>;
export const AdOffer = z.object({ offer_id: z.string(), currency: z.enum(["purse", "coins", "scout_trip"]), amount: z.number(), expires_at: z.string(), mode: z.enum(["test", "live"]).optional(), personalized: z.boolean().optional() });
export type AdOffer = z.infer<typeof AdOffer>;
export type RewardCurrency = "purse" | "coins";
// "scout_trip" unlocks one extra scouting trip a week; it grants no money (placement "scout" only).
export type OfferCurrency = RewardCurrency | "scout_trip";

export const adsApi = {
  status: () => call(AdsStatus, "GET", "/ads/status"),
  offer: (currency: OfferCurrency, placement: string) => call(AdOffer, "POST", "/ads/offers", { currency, placement }, true),
};
