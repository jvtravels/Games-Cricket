import type { ComponentType } from "react";
import { SCREENS as squad } from "./squad";
import { SCREENS as market } from "./market";
import { SCREENS as match } from "./match";
import { Welcome } from "./auth";
import { API_ENABLED } from "../api/client";
import { CreateClub } from "./server/CreateClub";
import { ServerWallet } from "./server/Wallet";
import { ServerSquad } from "./server/Squad";
import { ServerStarter } from "./server/Starter";
export const OVERRIDES: Record<string, ComponentType> = { ...squad, ...market, ...match, s01: Welcome,
  // With a backend configured, these read server state instead of the local store.
  ...(API_ENABLED ? { s03: CreateClub, s04: ServerStarter, s41: ServerWallet, squad: ServerSquad } : {}) };
