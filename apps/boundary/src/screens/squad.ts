import type { ComponentType } from "react";
import { HomeScreen } from "./squad/Home";
import { SquadScreen } from "./squad/Squad";
import { LineupScreen } from "./squad/Lineup";
import { OrderScreen } from "./squad/Order";
import { CaptainScreen } from "./squad/Captain";
import { PlanScreen } from "./squad/Plan";
import { WalletScreen } from "./squad/Wallet";
import { ClubScreen } from "./squad/Club";
// Real, store-bound screens. Keys are registry ids; they replace the static canvas screens.
export const SCREENS: Record<string, ComponentType> = {
  home: HomeScreen, squad: SquadScreen, s18: LineupScreen, s19: OrderScreen, s54: CaptainScreen, s20: PlanScreen, s41: WalletScreen, club: ClubScreen,
};
