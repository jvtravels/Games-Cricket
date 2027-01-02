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
const StaffSupportReportSchema = SupportReport.extend({
  account_id: z.string(), club_id: z.string().nullable(), club_name: z.string().nullable(),
  // what the report is about (a club or league), when the reporter named one
  subject_club_name: z.string().nullable().optional(),
  subject_account_id: z.string().nullable().optional(),
  subject_league_name: z.string().nullable().optional(),
});
export type StaffSupportReport = z.infer<typeof StaffSupportReportSchema>;
const StaffSupportListSchema = z.object({ items: z.array(StaffSupportReportSchema), open_total: z.number() });
export type StaffSupportList = z.infer<typeof StaffSupportListSchema>;

async function staffFetch<T>(schema: z.ZodType<T>, method: "GET" | "POST", path: string,
                             body?: unknown, idempotencyKey?: string): Promise<T> {
  if (!API_ENABLED) throw new ApiError(0, "not_configured", "The service is not configured.");
  const token = await accessToken();
  if (!token) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  let res: Response;
  try {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    res = await fetch(`${API_URL}/staff/v1${path}`, {
      method, headers, cache: "no-store", body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "network", "Can't reach the server.");
  }
  // The server answers 404 for "console off", "not staff" and "no MFA" alike, so this page can't tell them apart either.
  if (res.status === 404) throw new ApiError(404, "NOT_FOUND", "Not available.");
  if (res.status === 429) throw new ApiError(429, "RATE_LIMITED", "Too many requests. Wait a minute and try again.");
  if (!res.ok) {
    // Moderation refusals (403 role, 409 strikes/state, 422 reason) carry a plain sentence worth showing.
    const e = (await res.json().catch(() => null)) as { message?: unknown } | null;
    const msg = typeof e?.message === "string" && res.status < 500 ? e.message : `The server answered ${res.status}.`;
    throw new ApiError(res.status, "error", msg, res.headers.get("x-correlation-id") ?? undefined);
  }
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

// Moderation (flag `moderation`, moderator role). Every action needs a reason; renames count as strikes.
const ModClubHitSchema = z.object({
  id: z.string(), name: z.string(), city: z.string(), account_id: z.string().nullable(),
  account_status: z.string().nullable(), rename_allowed: z.boolean(), strikes: z.number(),
});
export type ModClubHit = z.infer<typeof ModClubHitSchema>;
const ModLeagueHitSchema = z.object({
  id: z.string(), name: z.string(), visibility: z.string(), commissioner_club_id: z.string(),
  commissioner_club_name: z.string(), commissioner_account_id: z.string().nullable(),
  account_status: z.string().nullable(), strikes: z.number(),
});
export type ModLeagueHit = z.infer<typeof ModLeagueHitSchema>;
const ModActionSchema = z.object({
  id: z.string(), kind: z.string(), target_account_id: z.string().nullable(), club_id: z.string().nullable(),
  league_id: z.string().nullable(), report_id: z.string().nullable(), reason: z.string(),
  old_value: z.string().nullable(), new_value: z.string().nullable(), strike: z.boolean(), severe: z.boolean(),
  policy_version: z.string(), at: z.string(),
});
export type ModAction = z.infer<typeof ModActionSchema>;

export const staffModClubs = (q: string) =>
  staffFetch(z.object({ items: z.array(ModClubHitSchema) }), "GET", `/moderation/clubs?q=${encodeURIComponent(q)}`);
export const staffModLeagues = (q: string) =>
  staffFetch(z.object({ items: z.array(ModLeagueHitSchema) }), "GET", `/moderation/leagues?q=${encodeURIComponent(q)}`);

export type ModActionBody = { reason: string; report_id?: string; severe?: boolean };
/** path: e.g. `/clubs/<id>/rename`. The key makes a retried click replay the first result instead of acting twice. */
export const staffModAction = (path: string, body: ModActionBody, key: string) =>
  staffFetch(ModActionSchema, "POST", `/moderation${path}`, body, key);

// Ad integrity (adint-v1): rewarded video totals against the daily ceilings, risk events, busiest networks (an
// 8-character hash prefix, never an address) and clubs. Any staff role can read; blocking needs a moderator.
const AdsOverviewSchema = z.object({
  integrity_version: z.string(), mode: z.string(),
  totals: z.array(z.object({ currency: z.string(), granted_24h: z.number(), ceiling_24h: z.number().nullable() })),
  risk_24h: z.array(z.object({ kind: z.string(), count: z.number() })),
  networks: z.array(z.object({ network: z.string().nullable(), clubs: z.number(), grants: z.number() })),
  clubs: z.array(z.object({ club_id: z.string(), name: z.string(), account_id: z.string(), ads_blocked: z.boolean(),
    grants_7d: z.number(), risk_7d: z.number() })),
  recent: z.array(z.object({ kind: z.string(), club_id: z.string().nullable(), account_id: z.string().nullable(),
    network: z.string().nullable(), detail: z.string().nullable(), at: z.string() })),
});
export type AdsOverview = z.infer<typeof AdsOverviewSchema>;
export const staffAdsOverview = () => staffFetch(AdsOverviewSchema, "GET", "/ads/overview");
/** block or unblock ad rewards for an account. The key makes a retried click replay the first result. */
export const staffAdsAction = (account: string, action: "block" | "unblock", reason: string, key: string) =>
  staffFetch(ModActionSchema, "POST", `/ads/accounts/${encodeURIComponent(account)}/${action}`, { reason }, key);
