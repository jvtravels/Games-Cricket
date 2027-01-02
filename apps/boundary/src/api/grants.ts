import { z } from "zod";
import { call } from "./client";

// Cycle purse grant (backend/app/domains/wallet/grants.py). The server fixes the amount; the client only claims.
export const GrantStatus = z.object({ policy_version: z.string(), amount_lakh: z.number(), available: z.boolean(), next_cycle_in_seconds: z.number() });
export type GrantStatus = z.infer<typeof GrantStatus>;
export const GrantClaim = z.object({ amount_lakh: z.number(), cycle: z.number(), next_cycle_in_seconds: z.number() });

export const grantsApi = {
  status: () => call(GrantStatus, "GET", "/grants/status"),
  claim: () => call(GrantClaim, "POST", "/grants/claim", {}, true),
};
