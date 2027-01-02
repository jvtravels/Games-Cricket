import type { ComponentType } from "react";
import { E01AuctionLastMinute, E02AuctionOutbid, E03AuctionSold, E04BidInsufficient, E05BidRosterFull, E06BidTimeout, E07LineupStale, E08LineupInvalid, E09HomeNoLeague, E10HomeNoFixture, E11OfflineSquad, E12MatchReconnecting, E13MissedDecision, E14TossWaiting, E15NoContest, E16TieSuperOver, E17SessionExpired, E18Maintenance, E19LargeText, E20DeleteAccount } from "./GroupStates";

// Edge-case screens reachable from the playable prototype.
export const STATE_SCREENS: Record<string, { name: string; C: ComponentType }> = {
  e01: { name: "E01 Auction last minute", C: E01AuctionLastMinute },
  e02: { name: "E02 Auction outbid", C: E02AuctionOutbid },
  e03: { name: "E03 Auction sold, read-only", C: E03AuctionSold },
  e04: { name: "E04 Bid rejected, not enough CR", C: E04BidInsufficient },
  e05: { name: "E05 Bid rejected, squad full", C: E05BidRosterFull },
  e06: { name: "E06 Bid timed out, retry safe", C: E06BidTimeout },
  e07: { name: "E07 Lineup stale, newer saved", C: E07LineupStale },
  e08: { name: "E08 Lineup invalid", C: E08LineupInvalid },
  e09: { name: "E09 Home with no league", C: E09HomeNoLeague },
  e10: { name: "E10 Home with no fixture", C: E10HomeNoFixture },
  e11: { name: "E11 Offline read-only squad", C: E11OfflineSquad },
  e12: { name: "E12 Match reconnecting with a gap", C: E12MatchReconnecting },
  e13: { name: "E13 Missed decision, saved policy", C: E13MissedDecision },
  e14: { name: "E14 Toss, not your turn", C: E14TossWaiting },
  e15: { name: "E15 Fixture no-contest", C: E15NoContest },
  e16: { name: "E16 Fixture tie, super over", C: E16TieSuperOver },
  e17: { name: "E17 Session expired", C: E17SessionExpired },
  e18: { name: "E18 Maintenance or update", C: E18Maintenance },
  e19: { name: "E19 Home at 200% text", C: E19LargeText },
  e20: { name: "E20 Delete account", C: E20DeleteAccount },
};
