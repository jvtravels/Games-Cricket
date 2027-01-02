import { z } from "zod";
import { call } from "./client";

// Tactical playbooks (backend/app/domains/clubs/playbooks.py, policy playbook-v1). Rules are in priority order.
export const PlaybookRule = z.object({ when: z.string(), at: z.number().nullable().default(null), do: z.string() });
export type PlaybookRule = z.infer<typeof PlaybookRule>;
export const Playbook = z.object({
  id: z.string(), name: z.string(), rules: z.array(PlaybookRule), scope: z.enum(["any", "league", "opponent"]),
  scope_id: z.string().nullable().default(null), scope_name: z.string().nullable().default(null), is_default: z.boolean(), version: z.number(), updated_at: z.string(),
});
export type Playbook = z.infer<typeof Playbook>;
export const Trigger = z.object({ when: z.string(), side: z.string(), at: z.array(z.number()).nullable(), do: z.array(z.string()) });
export type Trigger = z.infer<typeof Trigger>;
export const Playbooks = z.object({
  playbooks: z.array(Playbook), active: z.boolean(), policy: z.string(), max_playbooks: z.number(), max_rules: z.number(),
  triggers: z.array(Trigger), fields: z.record(z.string(), z.string()),
});
export type Playbooks = z.infer<typeof Playbooks>;
export const PlaybookHistory = z.object({
  fixture_id: z.string(), status: z.string(), playbook: z.string().nullable(),
  actions: z.array(z.object({
    innings: z.number(), over: z.number(), rule: z.number(), when: z.string(), at: z.number().nullable(), do: z.string(),
    bowler: z.string().nullable().optional(), incoming: z.string().nullable().optional(), outgoing: z.string().nullable().optional(),
  })),
});
export type PlaybookHistory = z.infer<typeof PlaybookHistory>;

export type PlaybookDraft = { name: string; rules: PlaybookRule[]; scope: Playbook["scope"]; scope_id: string | null };
const PB = "/club/playbooks";
export const playbookApi = {
  list: () => call(Playbooks, "GET", PB),
  create: (d: PlaybookDraft) => call(Playbook, "POST", PB, d, true),
  update: (id: string, expected_version: number, d: PlaybookDraft) => call(Playbook, "PUT", `${PB}/${id}`, { expected_version, ...d }, true),
  duplicate: (id: string) => call(Playbook, "POST", `${PB}/${id}/duplicate`, {}, true),
  makeDefault: (id: string) => call(Playbooks, "POST", `${PB}/${id}/default`, {}, true),
  remove: (id: string) => call(Playbooks, "DELETE", `${PB}/${id}`, undefined, true),
  history: (fixtureId: string) => call(PlaybookHistory, "GET", `/fixtures/${fixtureId}/playbook`),
};

/** The match situation in plain words. `at` is the threshold the rule was saved with. */
export function situation(when: string, at: number | string | null): string {
  switch (when) {
    case "powerplay": return "Powerplay (overs 1 to 6)";
    case "early_wickets": return `${at} wickets down before over 11`;
    case "partnership": return `Partnership reaches ${at} runs`;
    case "rrr_high": return `Required rate is ${at} or more`;
    case "lower_order": return `Lower order in (${at} wickets down)`;
    case "weak_vs_spin": return "Their batters struggle against spin";
    case "scoring_fast": return `They score ${at} or more an over (last 3 overs)`;
    case "death_reserve": return "Before the death overs (16 to 20)";
    case "impact_bat": return `Batting, ${at} wickets down`;
    case "impact_bowl": return `Bowling, after ${at} overs`;
    default: return when;
  }
}

export function response(d: string, at?: number | null): string {
  switch (d) {
    case "bat_attack": return "Bat aggressively";
    case "bat_balanced": return "Bat with balance";
    case "bat_safe": return "Cut risk and rebuild";
    case "bowl_spin": return "Bowl the best available spinner";
    case "bowl_defend": return "Bowl to contain";
    case "bowl_attack": return "Bowl to take wickets";
    case "bowl_reserve": return `Keep death bowlers back (${(at ?? 0) + 1} overs each)`;
    case "impact": return "Bring on the Impact substitute";
    default: return d;
  }
}

export const sideLabel = (side: string) => (side === "bat" ? "Batting" : "Bowling");
