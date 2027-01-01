import { z } from "zod";
import { call } from "./client";

// Tutorial checklist and manager profile (backend/app/domains/progress/service.py). Derived on the server
// from real records; the client only reads.
export const TutorialStep = z.object({ key: z.string(), title: z.string(), hint: z.string(), tab: z.string(), state: z.enum(["done", "todo", "locked"]) });
const Tutorial = z.object({ policy_version: z.string(), steps: z.array(TutorialStep), done: z.number(), total: z.number() });
const Achievement = z.object({ key: z.string(), title: z.string(), how: z.string(), earned: z.boolean(), earned_at: z.string().nullable() });
const Profile = z.object({
  policy_version: z.string(),
  reputation: z.object({ score: z.number(), tier: z.string(), next_tier_at: z.number().nullable() }),
  record: z.object({ played: z.number(), wins: z.number(), ties: z.number(), titles: z.number() }),
  achievements: z.array(Achievement),
});
export type Tutorial = z.infer<typeof Tutorial>;
export type Profile = z.infer<typeof Profile>;

export const progressApi = {
  tutorial: () => call(Tutorial, "GET", "/club/tutorial"),
  profile: () => call(Profile, "GET", "/club/profile"),
};
