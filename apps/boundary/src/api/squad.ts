import { z } from "zod";
import { call } from "./client";

// Squad management (backend app/contracts/squad.py, app/api/squad.py).
const Brief = z.object({ id: z.string(), name: z.string(), role: z.string(), rating: z.number() });
export type Brief = z.infer<typeof Brief>;
const Weakness = z.object({ code: z.string(), severity: z.enum(["high", "medium", "low"]), message: z.string() });
export type Weakness = z.infer<typeof Weakness>;
const Cover = z.object({ starter: Brief, replacement: Brief.nullable(), cover: z.enum(["same_role", "same_kind", "none"]), drop: z.number().nullable() });
export type Cover = z.infer<typeof Cover>;
const Analysis = z.object({
  capacity: z.object({ count: z.number(), min: z.number(), max: z.number(), can_sell: z.boolean(), can_buy: z.boolean() }),
  roles: z.array(z.object({ role: z.string(), group: z.string(), count: z.number(), in_xi: z.number(), typical_in_xi: z.number() })),
  groups: z.object({ batting: z.number(), keeping: z.number(), all_rounder: z.number(), bowling: z.number() }),
  strength: z.object({ squad_rating: z.number().nullable(), xi_rating: z.number().nullable(), batting: z.number().nullable(), bowling: z.number().nullable(), fielding: z.number().nullable() }),
  lineup_valid: z.boolean(), problems: z.array(z.string()), weaknesses: z.array(Weakness), bench: z.array(Cover),
  // Overseas rule (overseas-v1): null until the club picks a home country; optional for older API builds.
  overseas: z.object({ country: z.string(), policy: z.string(), xi: z.number(), squad: z.number(), xi_cap: z.number(), squad_cap: z.number(), ids: z.array(z.string()) }).nullable().optional(),
});
// No recommended XI or form advice (founder decision 2027-01-01: make the game competitive, not easy). Extra
// fields from an older API are ignored by zod.
export type Analysis = z.infer<typeof Analysis>;

const PresetLeague = z.object({ league_id: z.string(), name: z.string() });
const Preset = z.object({
  id: z.string(), name: z.string(), xi: z.array(z.string()), bench: z.array(z.string()), valid: z.boolean(), problems: z.array(z.string()),
  leagues: z.array(PresetLeague), updated_at: z.string(),
});
export type Preset = z.infer<typeof Preset>;
const PresetList = z.object({ items: z.array(Preset), max: z.number(), leagues: z.array(PresetLeague.extend({ preset_id: z.string().nullable() })) });
export type PresetList = z.infer<typeof PresetList>;
const LineupOut = z.object({ roster_version: z.number(), xi: z.array(z.string()), bench: z.array(z.string()) });

export const squadApi = {
  analysis: () => call(Analysis, "GET", "/club/squad/analysis"),
  presets: () => call(PresetList, "GET", "/club/lineups"),
  /** Without xi/bench the server saves the current main line-up. */
  save: (name: string, xi?: string[], bench?: string[]) => call(Preset, "POST", "/club/lineups", xi && bench ? { name, xi, bench } : { name }, true),
  rename: (id: string, name: string) => call(Preset, "PATCH", `/club/lineups/${id}`, { name }, true),
  remove: (id: string) => call(PresetList, "DELETE", `/club/lineups/${id}`, undefined, true),
  apply: (id: string, expected_roster_version: number) => call(LineupOut, "POST", `/club/lineups/${id}/apply`, { expected_roster_version }, true),
  assign: (leagueId: string, presetId: string | null) => call(PresetList, "PUT", `/club/leagues/${leagueId}/lineup`, { preset_id: presetId }, true),
};
