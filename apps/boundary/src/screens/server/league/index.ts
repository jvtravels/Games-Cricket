import type { ComponentType } from "react";
import { ServerBracket, ServerCalendar, ServerCreateLeague, ServerDiscover, ServerLeaguesHub, ServerSeasonResult, ServerTable } from "./League";
import { ServerPlan } from "../squad/Plan";
import { ServerBreak, ServerLive, ServerLobby, ServerResult, ServerScorecard } from "./Match";
import { ServerWatch } from "./LiveFeed";
import { ServerOpposition } from "./Opposition";
import { ServerAnalysis, ServerMatchHistory } from "./Analysis";

// Registry ids -> server-driven screens (used when API_ENABLED).
export const SERVER_LEAGUE: Record<string, ComponentType> = {
  leagues: ServerLeaguesHub, s22: ServerDiscover, s23: ServerCreateLeague, s26: ServerCalendar, s27: ServerTable, s28: ServerBracket,
  s29: ServerLobby, live: ServerLive, watch: ServerWatch, s35: ServerBreak, s36: ServerScorecard, s37: ServerResult, s38: ServerSeasonResult, opp: ServerOpposition,
  mx: ServerAnalysis, mh: ServerMatchHistory,
  // Toss and next-over plans live on the live screen; bat/bowl plans are the one saved match plan. Never fall back to local-store copies with a server.
  s30: ServerLive, s55: ServerLive, s32: ServerPlan, s33: ServerPlan,
};
