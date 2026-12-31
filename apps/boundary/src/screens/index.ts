import type { ComponentType } from "react";
import { SCREENS as squad } from "./squad";
import { SCREENS as market } from "./market";
import { SCREENS as match } from "./match";
import { Welcome } from "./auth";
import { SetupClub, SetupSquad } from "./onboarding";
import { API_ENABLED } from "../api/client";
import { CreateClub } from "./server/CreateClub";
import { ServerWallet } from "./server/Wallet";
import { ServerSquad } from "./server/SquadList";
import { ServerStarter } from "./server/Starter";
import { SERVER_SQUAD } from "./server/squad";
import { SERVER_MARKET } from "./server/market";
import { SERVER_LEAGUE } from "./server/league";
import { SERVER_TRADES } from "./server/trades";
import { withDesktop } from "./desktop";
const RAW: Record<string, ComponentType> = { ...squad, ...market, ...match, s01: Welcome, s03: SetupClub, s04: SetupSquad,
  // With a backend configured, these read server state instead of the local store.
  ...(API_ENABLED ? { s03: CreateClub, s04: ServerStarter, s41: ServerWallet, squad: ServerSquad, ...SERVER_SQUAD, ...SERVER_MARKET, ...SERVER_TRADES, ...SERVER_LEAGUE } : {}) };
export const OVERRIDES: Record<string, ComponentType> = Object.fromEntries(
  Object.entries(RAW).map(([id, C]) => [id, withDesktop(id, C)]));
