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
import { SERVER_ACCOUNT } from "./server/account";
import { SERVER_PROFILE } from "./server/profile";
import { withDesktop } from "./desktop";
import { OfflineNotifications } from "./notifications";
import { Activity, History, Settings, Support } from "./extra/Club";
import * as X from "./extra/More";
const RAW: Record<string, ComponentType> = { ...squad, ...market, ...match, s01: Welcome, s03: SetupClub, s04: SetupSquad,
  notifications: OfflineNotifications, s07: Activity, s39: History, s47: Settings, s48: Support, s16: X.Profile, s17: X.Train, s12: X.Sell, s13: X.Listings, s14: X.Transfers, s22: X.Discover, s23: X.Create, s24: X.Invite, s25: X.Season, s28: X.Bracket, s30: X.Toss, s32: X.Bat, s33: X.Bowl, s34: X.Impact, s55: X.Queue, s42: X.Shop, s43: X.Buy, s44: X.Earn, s45: X.Offers, s46: X.Claim,
  // With a backend configured, these read server state instead of the local store.
  ...(API_ENABLED ? { s03: CreateClub, s04: ServerStarter, s41: ServerWallet, squad: ServerSquad, ...SERVER_SQUAD, ...SERVER_MARKET, ...SERVER_TRADES, ...SERVER_ACCOUNT, ...SERVER_PROFILE, ...SERVER_LEAGUE } : {}) };
export const OVERRIDES: Record<string, ComponentType> = Object.fromEntries(
  Object.entries(RAW).map(([id, C]) => [id, withDesktop(id, C)]));
