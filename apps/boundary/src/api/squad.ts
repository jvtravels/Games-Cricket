import { z } from "zod";
import { call } from "./client";

// Squad management (backend app/contracts/squad.py, app/api/squad.py).
const Brief = z.object({ id: z.string(), name: z.string(), role: z.string(), rating: z.number() });
export type Brief = z.infer<typeof Brief>;
const Pick = Brief.extend({ why: z.string() });
const Weakness = z.object({ code: z.string(), severity: z.enum(["high", "medium", "low"]), message: z.string() });
export type Weakness = z.infer<typeof Weakness>;
const Cover = z.object({ starter: Brief, replacement: Brief.nullable(), cover: z.enum(["same_role", "same_kind", "none"]), drop: z.number().nullable() });
export type Cover = z.infer<typeof Cover>;
const Recommended = z.object({
  variant: z.enum(["balanced", "spin", "pace"]), xi: z.array(Pick), bench: z.array(Brief),
  changes: z.object({ added: z.array(z.string()), removed: z.array(z.string()) }),
});
export type Recommended = z.infer<typeof Recommended>;
const FormPick = Brief.extend({ label: z.enum(["hot", "good", "neutral", "poor", "cold"]), label_text: z.string(), score: z.number(), why: z.string() });
export type FormPick = z.infer<typeof FormPick>;
const FormAdvice = z.object({ policy: z.string(), in_form_unpicked: z.array(FormPick), out_of_form_picked: z.array(FormPick), in_form_picked: z.number(), note: z.string() });
const Analysis = z.object({
  capacity: z.object({ count: z.number(), min: z.number(), max: z.number(), can_sell: z.boolean(), can_buy: z.boolean() }),
  roles: z.array(z.object({ role: z.string(), group: z.string(), count: z.number(), in_xi: z.number(), typical_in_xi: z.number() })),
  groups: z.object({ batting: z.number(), keeping: z.number(), all_rounder: z.number(), bowling: z.number() }),
  strength: z.object({ squad_rating: z.number().nullable(), xi_rating: z.number().nullable(), batting: z.number().nullable(), bowling: z.number().nullable(), fielding: z.number().nullable() }),
  lineup_valid: z.boolean(), problems: z.array(z.string()), weaknesses: z.array(Weakness), bench: z.array(Cover), recommended: Recommended.nullable(),
  form: FormAdvice, note: z.string(),
});
export type Analysis = z.infer<typeof Analysis>;
export type Variant = Recommended["variant"];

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
  analysis: (variant: Variant = "balanced") => call(Analysis, "GET", `/club/squad/analysis?variant=${variant}`),
  presets: () => call(PresetList, "GET", "/club/lineups"),
  /** Without xi/bench the server saves the current main line-up. */
  save: (name: string, xi?: string[], bench?: string[]) => call(Preset, "POST", "/club/lineups", xi && bench ? { name, xi, bench } : { name }, true),
  rename: (id: string, name: string) => call(Preset, "PATCH", `/club/lineups/${id}`, { name }, true),
  remove: (id: string) => call(PresetList, "DELETE", `/club/lineups/${id}`, undefined, true),
  apply: (id: string, expected_roster_version: number) => call(LineupOut, "POST", `/club/lineups/${id}/apply`, { expected_roster_version }, true),
  assign: (leagueId: string, presetId: string | null) => call(PresetList, "PUT", `/club/leagues/${leagueId}/lineup`, { preset_id: presetId }, true),
};
