import type { ComponentType } from "react";
import { LeaguesHub, Calendar, Table, SeasonResult } from "./match/League";
import { Lobby } from "./match/Lobby";
import { Live } from "./match/Live";
import { Scorecard, Break } from "./match/Cards";
import { Result } from "./match/Result";
// Real, store-bound screens. Keys are registry ids; they replace the static canvas screens.
export const SCREENS: Record<string, ComponentType> = {
  leagues: LeaguesHub, s26: Calendar, s27: Table, s29: Lobby, live: Live, s35: Break, s36: Scorecard, s37: Result, s38: SeasonResult,
};
