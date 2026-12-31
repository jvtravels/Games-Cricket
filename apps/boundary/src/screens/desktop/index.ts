import { createElement, type ComponentType } from "react";
import { useWide } from "../../ui/kit";
import { DesktopHome } from "./Home";
import { DesktopMarket } from "./Market";
import { DesktopBid } from "./Bid";
import { DesktopSquad } from "./Squad";
import { DesktopLeagues } from "./Leagues";
import { DesktopLive } from "./Live";
import { DesktopBracket, DesktopCalendar, DesktopCreateLeague, DesktopDiscover } from "./LeagueFlows";

export { DesktopLanding } from "./Landing";

/** Desktop layouts (viewport >= 900px), keyed by the same screen ids the server screens use. */
export const DESKTOP: Record<string, ComponentType> = {
  home: DesktopHome,
  market: DesktopMarket,
  bid: DesktopBid,
  squad: DesktopSquad,
  leagues: DesktopLeagues,
  live: DesktopLive,
  s22: DesktopDiscover,
  s23: DesktopCreateLeague,
  s26: DesktopCalendar,
  s28: DesktopBracket,
};

/** Renders the desktop layout for `id` on wide viewports, otherwise the mobile screen. */
export function withDesktop(id: string, Mobile: ComponentType): ComponentType {
  const Wide = DESKTOP[id];
  if (!Wide) return Mobile;
  const Screen = () => (useWide() ? createElement(Wide) : createElement(Mobile));
  Screen.displayName = `WithDesktop(${id})`;
  return Screen;
}
