import type { ComponentType } from "react";
import Market from "./market/Market";
import Bid from "./market/Bid";
import MyBids from "./market/MyBids";
// Real, store-bound screens. Keys are registry ids; they replace the static canvas screens.
export const SCREENS: Record<string, ComponentType> = { market: Market, bid: Bid, s11: MyBids };
