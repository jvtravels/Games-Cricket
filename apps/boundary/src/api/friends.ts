import { z } from "zod";
import { call } from "./client";

// Friends and compare (backend/app/domains/friends/service.py). Compare is aggregate squad numbers only.
export const FriendClub = z.object({ club_id: z.string(), name: z.string(), city: z.string() });
export type FriendClub = z.infer<typeof FriendClub>;
export const FriendsOut = z.object({ friends: z.array(FriendClub), incoming: z.array(FriendClub), outgoing: z.array(FriendClub) });
export type FriendsOut = z.infer<typeof FriendsOut>;
const Done = z.object({ club_id: z.string(), status: z.string() });
export const CompareSide = z.object({ club_id: z.string(), name: z.string(), city: z.string(), squad_size: z.number(), top11_total: z.number(), top11_average: z.number(), age_days: z.number() });
export type CompareSide = z.infer<typeof CompareSide>;
// Head-to-head: finished meetings in any league. Optional so an older server still parses.
export const HeadToHead = z.object({ played: z.number(), my_wins: z.number(), their_wins: z.number(), other: z.number(), recent: z.array(z.object({ fixture_id: z.string(), at: z.string(), result_text: z.string().nullable(), won: z.boolean().nullable() })) });
export const CompareOut = z.object({ me: CompareSide, them: CompareSide, head_to_head: HeadToHead.optional() });
export type CompareOut = z.infer<typeof CompareOut>;

export const friendsApi = {
  list: () => call(FriendsOut, "GET", "/friends"),
  request: (club_name: string) => call(Done, "POST", "/friends/requests", { club_name }, true),
  accept: (id: string) => call(Done, "POST", `/friends/${id}/accept`, {}, true),
  remove: (id: string) => call(Done, "POST", `/friends/${id}/remove`, {}, true),
  compare: (id: string) => call(CompareOut, "GET", `/friends/${id}/compare`),
};
