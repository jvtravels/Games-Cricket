import { z } from "zod";
import { call, Season } from "./client";

// Training, invite rotation and season edits (backend/app/contracts/v1.py: TrainingState, TrainOut, EditSeason).
export const SkillState = z.object({
  skill: z.string(), value: z.number(), xp: z.number(), xp_threshold: z.number(), at_potential: z.boolean(),
  next_session_upgrade: z.boolean().default(false),
});
export const SkillChange = z.object({
  source: z.enum(["training", "ageing"]), skill: z.string(), before: z.number(), after: z.number(),
  xp_gained: z.number().nullable(), at: z.number(),
});
export const TrainingState = z.object({
  trained_this_week: z.boolean(), next_eligible_epoch: z.number(), growth_this_cycle: z.number(), growth_cap: z.number(),
  xp_per_session: z.number(), skills: z.array(SkillState),
  recommendation: z.object({ skill: z.string(), reasons: z.array(z.string()) }).nullable().default(null),
  recommendation_note: z.string().nullable().default(null),
  history: z.array(SkillChange).default([]),
});
export type SkillChange = z.infer<typeof SkillChange>;
export const TrainOut = z.object({
  player_id: z.string(), skill: z.string(), skill_before: z.number(), skill_after: z.number(), upgraded: z.boolean(), xp: z.number(),
  xp_before: z.number(), xp_gained: z.number(), xp_next_threshold: z.number(), rating: z.number(), next_eligible_epoch: z.number(),
});
export type TrainingState = z.infer<typeof TrainingState>;
export type TrainOut = z.infer<typeof TrainOut>;

export type SeasonEdit = { name?: string; capacity?: number; frequency?: number; timezone?: string; start_minute?: number };

export const squadExtraApi = {
  training: (playerId: string) => call(TrainingState, "GET", `/players/${playerId}/training`),
  train: (playerId: string, skill: string) => call(TrainOut, "POST", `/players/${playerId}/train`, { skill }, true),
  rotateInvite: (seasonId: string) => call(Season, "POST", `/seasons/${seasonId}/invites/rotate`, {}, true),
  editSeason: (seasonId: string, b: SeasonEdit) => call(Season, "PATCH", `/seasons/${seasonId}`, b, true),
};
