import { z } from "zod";
import { accessToken } from "../auth";
import { API_ENABLED, API_URL, ApiError, SupportReport } from "./client";

// Staff console (backend/app/api/staff.py, ADR 0009). It lives under /staff/v1, outside the player API, so
// it does not go through call(): no offline cache, no wake retries, no saved copies.
const StaffOverviewSchema = z.object({
  accounts: z.number(), clubs: z.number(), leagues: z.number(),
  jobs: z.record(z.string(), z.number()),
  outbox_pending: z.number(),
  worker_heartbeat_age_seconds: z.number().nullable(),
  flags: z.record(z.string(), z.boolean()),
});
export type StaffOverview = z.infer<typeof StaffOverviewSchema>;

// Support reports (screen 48) as staff see them: the report plus the reporting account and club ids.
const StaffSupportReportSchema = SupportReport.extend({ account_id: z.string(), club_id: z.string().nullable(), club_name: z.string().nullable() });
export type StaffSupportReport = z.infer<typeof StaffSupportReportSchema>;
const StaffSupportListSchema = z.object({ items: z.array(StaffSupportReportSchema), open_total: z.number() });
export type StaffSupportList = z.infer<typeof StaffSupportListSchema>;

async function staffFetch<T>(schema: z.ZodType<T>, method: "GET" | "POST", path: string): Promise<T> {
  if (!API_ENABLED) throw new ApiError(0, "not_configured", "The service is not configured.");
  const token = await accessToken();
  if (!token) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  let res: Response;
  try {
    res = await fetch(`${API_URL}/staff/v1${path}`, { method, headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  } catch {
    throw new ApiError(0, "network", "Can't reach the server.");
  }
  // The server answers 404 for "console off", "not staff" and "no MFA" alike, so this page can't tell them apart either.
  if (res.status === 404) throw new ApiError(404, "NOT_FOUND", "Not available.");
  if (res.status === 429) throw new ApiError(429, "RATE_LIMITED", "Too many requests. Wait a minute and try again.");
  if (!res.ok) throw new ApiError(res.status, "error", `The server answered ${res.status}.`, res.headers.get("x-correlation-id") ?? undefined);
  return schema.parse(await res.json());
}

const StaffAccessSchema = z.object({ role: z.string(), second_step_done: z.boolean() });
export type StaffAccess = z.infer<typeof StaffAccessSchema>;
/** Staff only (404 to everyone else): whether this session still needs the second sign-in step. */
export const staffAccess = () => staffFetch(StaffAccessSchema, "GET", "/access");
export const staffOverview = () => staffFetch(StaffOverviewSchema, "GET", "/overview");
export const staffSupportReports = () => staffFetch(StaffSupportListSchema, "GET", "/support/reports");
/** Resolving twice returns the report unchanged, so a retried click is safe. */
export const staffResolveReport = (id: string) => staffFetch(StaffSupportReportSchema, "POST", `/support/reports/${encodeURIComponent(id)}/resolve`);
