import { z } from "zod";
import { accessToken } from "../auth";
import { API_ENABLED, API_URL, ApiError } from "./client";

// Staff console (backend/app/api/staff.py, ADR 0009). Read-only. It lives under /staff/v1, outside the
// player API, so it does not go through call(): no offline cache, no wake retries, no saved copies.
const StaffOverviewSchema = z.object({
  accounts: z.number(), clubs: z.number(), leagues: z.number(),
  jobs: z.record(z.string(), z.number()),
  outbox_pending: z.number(),
  worker_heartbeat_age_seconds: z.number().nullable(),
  flags: z.record(z.string(), z.boolean()),
});
export type StaffOverview = z.infer<typeof StaffOverviewSchema>;

export async function staffOverview(): Promise<StaffOverview> {
  if (!API_ENABLED) throw new ApiError(0, "not_configured", "The service is not configured.");
  const token = await accessToken();
  if (!token) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  let res: Response;
  try {
    res = await fetch(`${API_URL}/staff/v1/overview`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  } catch {
    throw new ApiError(0, "network", "Can't reach the server.");
  }
  // The server answers 404 for "console off", "not staff" and "no MFA" alike, so this page can't tell them apart either.
  if (res.status === 404) throw new ApiError(404, "NOT_FOUND", "Not available.");
  if (!res.ok) throw new ApiError(res.status, "error", `The server answered ${res.status}.`, res.headers.get("x-correlation-id") ?? undefined);
  return StaffOverviewSchema.parse(await res.json());
}
