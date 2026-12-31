import { z } from "zod";
import { call } from "./client";

// Daily login reward (backend/app/domains/wallet/daily.py). The server fixes the amount; the client only claims.
export const DailyStatus = z.object({ policy_version: z.string(), available: z.boolean(), streak: z.number(), amount_coins: z.number(), next_in_seconds: z.number() });
export type DailyStatus = z.infer<typeof DailyStatus>;
export const DailyClaim = z.object({ amount_coins: z.number(), streak: z.number(), next_in_seconds: z.number() });

export const dailyApi = {
  status: () => call(DailyStatus, "GET", "/daily/status"),
  claim: () => call(DailyClaim, "POST", "/daily/claim", {}, true),
};
