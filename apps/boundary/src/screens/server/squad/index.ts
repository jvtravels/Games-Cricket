import type { ComponentType } from "react";
import { ServerHome } from "./Home";
import { ServerLineup } from "./Lineup";
import { ServerOrder } from "./Order";
import { ServerCaptain } from "./Captain";
import { ServerPlan } from "./Plan";
import { ServerClub } from "./Club";
import { ServerAnalysis } from "./Analysis";
import { ServerLineups } from "./Lineups";
import { ServerBowlPlan } from "./BowlPlan";
import { ServerSuperOver } from "./SuperOver";
import { ServerPlaybooks } from "./Playbooks";
import { ServerScout } from "../Scout";

// Registry ids (see screens/index.ts) -> server-backed squad screens.
export const SERVER_SQUAD: Record<string, ComponentType> = { home: ServerHome, s18: ServerLineup, s19: ServerOrder, s54: ServerCaptain, s20: ServerPlan, club: ServerClub, analysis: ServerAnalysis, lineups: ServerLineups, bowlplan: ServerBowlPlan, superover: ServerSuperOver, playbooks: ServerPlaybooks, scout: ServerScout };
