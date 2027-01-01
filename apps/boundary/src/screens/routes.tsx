import { Suspense, createElement, lazy, type ComponentType, type LazyExoticComponent } from "react";
import { useWide } from "../ui/kit";
import { NotAvailable, ScreenLoading } from "../ui/NotAvailable";
import { Toast } from "../ui/Toast";

/* The online build's screens, one lazily loaded chunk per screen file, keyed by registry id. Nothing here (or in
   anything it imports) may reach the local prototype: scripts/check-demo-modules.js fails the build if it does. */

type Lazy = LazyExoticComponent<ComponentType>;
const load = <M,>(f: () => Promise<M>, pick: (m: M) => ComponentType): Lazy => lazy(() => f().then((m) => ({ default: pick(m) })));

const Welcome = load(() => import("./auth"), (m) => m.Welcome);
const Home = load(() => import("./server/squad/Home"), (m) => m.ServerHome);
const Lineup = load(() => import("./server/squad/Lineup"), (m) => m.ServerLineup);
const Order = load(() => import("./server/squad/Order"), (m) => m.ServerOrder);
const Captain = load(() => import("./server/squad/Captain"), (m) => m.ServerCaptain);
const Plan = load(() => import("./server/squad/Plan"), (m) => m.ServerPlan);
const Club = load(() => import("./server/squad/Club"), (m) => m.ServerClub);
const Bid = load(() => import("./server/market/Bid"), (m) => m.ServerBid);
const League = (pick: (m: typeof import("./server/league/League")) => ComponentType) => load(() => import("./server/league/League"), pick);
const Match = (pick: (m: typeof import("./server/league/Match")) => ComponentType) => load(() => import("./server/league/Match"), pick);
const Live = Match((m) => m.ServerLive);

export const API_SCREENS: Record<string, Lazy> = {
  s01: Welcome,
  s03: load(() => import("./server/CreateClub"), (m) => m.CreateClub),
  s04: load(() => import("./server/Starter"), (m) => m.ServerStarter),
  home: Home, s18: Lineup, s19: Order, s54: Captain, s20: Plan, club: Club,
  squad: load(() => import("./server/SquadList"), (m) => m.ServerSquad),
  s41: load(() => import("./server/Wallet"), (m) => m.ServerWallet),
  market: load(() => import("./server/market/Market"), (m) => m.ServerMarket),
  bid: Bid, s09: Bid,
  s11: load(() => import("./server/market/MyBids"), (m) => m.ServerMyBids),
  s12: load(() => import("./server/market/Sell"), (m) => m.ServerSell),
  s13: load(() => import("./server/market/Listings"), (m) => m.ServerListings),
  watch: load(() => import("./server/market/Watchlist"), (m) => m.ServerWatchlist),
  s14: load(() => import("./server/trades/Trades"), (m) => m.ServerTrades),
  leagues: League((m) => m.ServerLeaguesHub), s22: League((m) => m.ServerDiscover), s23: League((m) => m.ServerCreateLeague),
  s26: League((m) => m.ServerCalendar), s27: League((m) => m.ServerTable), s28: League((m) => m.ServerBracket), s38: League((m) => m.ServerSeasonResult),
  s29: Match((m) => m.ServerLobby), live: Live, s35: Match((m) => m.ServerBreak), s36: Match((m) => m.ServerScorecard), s37: Match((m) => m.ServerResult),
  // Toss and next-over plans live on the live screen; bat/bowl plans are the one saved match plan.
  s30: Live, s55: Live, s32: Plan, s33: Plan,
  s07: load(() => import("./server/account/Activity"), (m) => m.ServerActivity),
  s39: load(() => import("./server/account/History"), (m) => m.ServerHistory),
  s47: load(() => import("./server/account/Settings"), (m) => m.ServerSettings),
  s48: load(() => import("./server/account/Support"), (m) => m.ServerSupport),
  s44: load(() => import("./server/account/Earn"), (m) => m.ServerEarn),
  s42: load(() => import("./server/account/Colours"), (m) => m.ServerColours),
  s16: load(() => import("./server/profile/Profile"), (m) => m.ServerProfile),
  s17: load(() => import("./server/profile/Training"), (m) => m.ServerTraining),
  s25: load(() => import("./server/profile/Season"), (m) => m.ServerSeasonHub),
  s24: load(() => import("./server/profile/Clubs"), (m) => m.ServerClubs),
};

/** Desktop layouts (viewport >= 900px) for some screens; loaded only on a wide viewport. */
const Flows = (pick: (m: typeof import("./desktop/LeagueFlows")) => ComponentType) => load(() => import("./desktop/LeagueFlows"), pick);
export const DESKTOP_SCREENS: Record<string, Lazy> = {
  home: load(() => import("./desktop/Home"), (m) => m.DesktopHome),
  market: load(() => import("./desktop/Market"), (m) => m.DesktopMarket),
  bid: load(() => import("./desktop/Bid"), (m) => m.DesktopBid),
  squad: load(() => import("./desktop/Squad"), (m) => m.DesktopSquad),
  leagues: load(() => import("./desktop/Leagues"), (m) => m.DesktopLeagues),
  live: load(() => import("./desktop/Live"), (m) => m.DesktopLive),
  s22: Flows((m) => m.DesktopDiscover), s23: Flows((m) => m.DesktopCreateLeague), s26: Flows((m) => m.DesktopCalendar), s28: Flows((m) => m.DesktopBracket),
};

/** Screen ids the design covers that the online build does not have yet (impact player, Coin purchase,
 *  promotions, claims, and the state gallery). They show "Not available yet", never prototype data. */
export const NOT_BUILT = new Set(["s34", "s43", "s45", "s46", ...Array.from({ length: 20 }, (_, i) => `e${String(i + 1).padStart(2, "0")}`)]);

export type RouteKind = "screen" | "not-built" | "not-found";
export const routeKind = (id: string | undefined): RouteKind =>
  id && Object.prototype.hasOwnProperty.call(API_SCREENS, id) ? "screen" : id && NOT_BUILT.has(id) ? "not-built" : "not-found";

/** The online build's single route: the screen for `id`, its desktop layout when wide, or an honest empty page. */
export function ApiRoute({ id }: { id: string | undefined }) {
  const wide = useWide();
  const kind = routeKind(id);
  if (kind !== "screen") return <NotAvailable known={kind === "not-built"} />;
  // The components are module-level lazy components picked from a table, not created here.
  const screen = (wide && DESKTOP_SCREENS[id!]) || API_SCREENS[id!];
  return (
    <>
      <Suspense fallback={<ScreenLoading />}>{createElement(screen)}</Suspense>
      <Toast />
    </>
  );
}
