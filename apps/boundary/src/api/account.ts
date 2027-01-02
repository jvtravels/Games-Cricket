import { z } from "zod";
import { call, Inbox, NotificationPrefs, Standing, Season } from "./client";

// Account, activity and history endpoints (backend/app/api/v1.py, contracts/v1.py).
export const DeleteOut = z.object({ status: z.string(), purge_at: z.string() });
export type DeleteOut = z.infer<typeof DeleteOut>;
export const DeletionState = z.object({ status: z.string(), purge_at: z.string().nullable() });
export type DeletionState = z.infer<typeof DeletionState>;
export const ExportData = z.record(z.string(), z.unknown());
// consent-v1: accepted legal version, 18+ self declaration and the personalised ads choice (GET /v1/me/privacy).
export const PrivacyState = z.object({
  legal_version: z.string(), accepted_version: z.string().nullable(), accepted_at: z.string().nullable(),
  legal_accepted: z.boolean(), adult_confirmed: z.boolean(), adult_confirmed_at: z.string().nullable(),
  personalized_ads: z.boolean(),
});
export type PrivacyState = z.infer<typeof PrivacyState>;

export const accountApi = {
  inbox: () => call(Inbox, "GET", "/inbox?limit=50"),
  /** Marks everything up to `seq` as read. The server rejects a position past the newest message. */
  markRead: (up_to_seq: number) => call(Inbox, "POST", "/inbox/read", { up_to_seq }, true),
  notificationPrefs: () => call(NotificationPrefs, "GET", "/inbox/preferences"),
  setNotificationPref: (patch: Partial<NotificationPrefs>) => call(NotificationPrefs, "PUT", "/inbox/preferences", patch, true),
  myLeagues: () => call(z.array(Season), "GET", "/me/leagues"),
  standings: (seasonId: string) => call(z.array(Standing), "GET", `/seasons/${seasonId}/standings`),
  exportData: () => call(ExportData, "GET", "/me/export"),
  deletionState: () => call(DeletionState, "GET", "/me/deletion"),
  cancelDeletion: () => call(DeletionState, "POST", "/me/delete/cancel", undefined, true),
  privacy: () => call(PrivacyState, "GET", "/me/privacy"),
  acceptLegal: (version: string) => call(PrivacyState, "POST", "/me/privacy/accept", { version }),
  confirmAdult: () => call(PrivacyState, "POST", "/me/privacy/adult", { minimum_age: 18, confirmed: true }),
  setPersonalizedAds: (personalized: boolean) => call(PrivacyState, "POST", "/me/privacy/ads", { personalized }),
  deleteAccount: () => call(DeleteOut, "POST", "/me/delete", { confirm: true }, true),
};
