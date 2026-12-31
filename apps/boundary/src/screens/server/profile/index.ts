import type { ComponentType } from "react";
import { ServerProfile } from "./Profile";
import { ServerTraining } from "./Training";
import { ServerSeasonHub } from "./Season";
import { ServerClubs } from "./Clubs";

// Registry ids -> server-driven screens (used when API_ENABLED).
export const SERVER_PROFILE: Record<string, ComponentType> = { s16: ServerProfile, s17: ServerTraining, s25: ServerSeasonHub, s24: ServerClubs };
