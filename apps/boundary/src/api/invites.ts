import { z } from "zod";
import { call, Season } from "./client";

// Addressed league invitations (backend/app/domains/leagues/invites.py). Behind the friends flag: 404 when off.
export const LeagueInvite = z.object({
  id: z.string(), season_id: z.string(), league_name: z.string(), from_name: z.string(), capacity: z.number(), members: z.number(),
  seats_left: z.number(), frequency: z.number(), private: z.boolean(), recruiting_deadline: z.string().nullable(), created_at: z.string(),
});
export type LeagueInvite = z.infer<typeof LeagueInvite>;
const Out = z.object({ items: z.array(LeagueInvite) });
const Action = z.object({ id: z.string(), status: z.string() });

export const invitesApi = {
  mine: () => call(Out, "GET", "/league-invites"),
  accept: (id: string) => call(Season, "POST", `/league-invites/${id}/accept`, {}, true),
  decline: (id: string) => call(Action, "POST", `/league-invites/${id}/decline`, {}, true),
  send: (seasonId: string, clubId: string) => call(Action, "POST", `/seasons/${seasonId}/invites/send`, { club_id: clubId }, true),
};
