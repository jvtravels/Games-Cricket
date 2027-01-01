import type { ComponentType } from "react";
import { SCREENS as squad } from "../squad";
import { SCREENS as market } from "../market";
import { SCREENS as match } from "../match";
import { Welcome } from "../auth";
import { SetupClub, SetupSquad } from "../onboarding";
import { Activity, History, Settings, Support } from "../extra/Club";
import * as X from "../extra/More";

/* Local prototype only (no EXPO_PUBLIC_API_URL): registry ids -> screens that read the local game store.
   The online build never imports this file; its screens are in screens/routes.tsx. */
export const OVERRIDES: Record<string, ComponentType> = { ...squad, ...market, ...match, s01: Welcome, s03: SetupClub, s04: SetupSquad,
  s07: Activity, s39: History, s47: Settings, s48: Support, s16: X.Profile, s17: X.Train, s12: X.Sell, s13: X.Listings, s14: X.Transfers, s22: X.Discover, s23: X.Create, s24: X.Invite, s25: X.Season, s28: X.Bracket, s30: X.Toss, s32: X.Bat, s33: X.Bowl, s34: X.Impact, s55: X.Queue, s42: X.Shop, s43: X.Buy, s44: X.Earn, s45: X.Offers, s46: X.Claim };
