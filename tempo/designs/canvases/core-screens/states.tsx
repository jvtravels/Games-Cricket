import type { ComponentType } from "react";
import { QueryProvider } from "@/query/provider";
import HomeScreen from "@/features/home/HomeScreen";
import SquadScreen from "@/features/squad/SquadScreen";
import MarketScreen from "@/features/market/MarketScreen";
import { SessionOverride, type SessionState } from "@/lib/session";
import { TabStatus, type TabName, type TabStatusKind } from "@/components/ui/TabStatus";
import LeaguesScreen from "@/features/leagues/LeaguesScreen";
import { Lobby, Scorecard, MatchResult } from "@/features/screens/match";
import { Welcome } from "@/features/screens/onboarding";
import { Activity } from "@/features/screens/onboarding";
import { AccountLocked } from "@/features/screens/experience";
import { SUGGESTED } from "@/lib/starterDraft";

// Each board renders a real screen against its own session values (SessionOverride), so many states sit side by side
// without touching the app's real session. Sample data only; the server owns real state.
const NO_TIPS = { "tip:home": true, "tip:market": true, "tip:squad": true, "tip:leagues": true };
const BASE: Partial<SessionState> = { ready: true, onboarded: true, flags: NO_TIPS, league: true, squad: [...SUGGESTED], phase: "prep", lineupSaved: false, bids: [], reserved: 0, signed: [], round: 3, won: 1, lost: 1, lastWon: null };

function make(Screen: ComponentType, patch: Partial<SessionState>, h = 959): ComponentType {
  return function Board() {
    return (
      <QueryProvider>
        <SessionOverride.Provider value={{ ...BASE, ...patch }}>
          <div style={{ width: 390, height: h, display: "flex", flexDirection: "column" }}><Screen /></div>
        </SessionOverride.Provider>
      </QueryProvider>
    );
  };
}

const bid = (id: string, name: string, role: string, max: number) => ({ id, name, role, max });
const won = { id: "a2", name: "Tomas Okafor", role: "Pace bowler", age: 27, rating: 68, pot: 80, bat: 30, bwl: 77, fld: 66, paid: 330 };
const won2 = { id: "a3", name: "Ravi Santorini", role: "Spinner", age: 22, rating: 64, pot: 79, bat: 25, bwl: 72, fld: 62, paid: 90 };

const homeDefs: [string, ComponentType][] = [
  ["hs1", make(HomeScreen, { league: false, round: 1, won: 0, lost: 0 })],
  ["hs2", make(HomeScreen, {})],
  ["hs3", make(HomeScreen, { lineupSaved: true })],
  ["hs4", make(HomeScreen, { lineupSaved: true, phase: "inMatch" })],
  ["hs5", make(HomeScreen, { phase: "played", lastWon: true, won: 2 })],
  ["hs6", make(HomeScreen, { phase: "played", lastWon: false, lost: 2 })],
  ["hs7", make(HomeScreen, { bids: [bid("a1", "Arjun Veldt", "Opening bat", 900), bid("a4", "Eli Marchetti", "Keeper-bat", 160)], reserved: 1060 })],
  ["hs8", make(HomeScreen, { purse: 120, signed: [won, won2], lineupSaved: true })],
];

const otherDefs: [string, ComponentType][] = [
  ["ss1", make(SquadScreen, {}, 780)],
  ["ss2", make(SquadScreen, { lineupSaved: true }, 780)],
  ["ss3", make(SquadScreen, { signed: [won, won2] }, 780)],
  ["ms1", make(MarketScreen, {}, 780)],
  ["ms2", make(MarketScreen, { bids: [bid("a1", "Arjun Veldt", "Opening bat", 900), bid("a2", "Tomas Okafor", "Pace bowler", 330)], reserved: 1230 }, 780)],
];

export const hs1 = homeDefs.find(([k]) => k === "hs1")![1];
export const hs2 = homeDefs.find(([k]) => k === "hs2")![1];
export const hs3 = homeDefs.find(([k]) => k === "hs3")![1];
export const hs4 = homeDefs.find(([k]) => k === "hs4")![1];
export const hs5 = homeDefs.find(([k]) => k === "hs5")![1];
export const hs6 = homeDefs.find(([k]) => k === "hs6")![1];
export const hs7 = homeDefs.find(([k]) => k === "hs7")![1];
export const hs8 = homeDefs.find(([k]) => k === "hs8")![1];
export const ss1 = otherDefs.find(([k]) => k === "ss1")![1];
export const ss2 = otherDefs.find(([k]) => k === "ss2")![1];
export const ss3 = otherDefs.find(([k]) => k === "ss3")![1];
export const ms1 = otherDefs.find(([k]) => k === "ms1")![1];
export const ms2 = otherDefs.find(([k]) => k === "ms2")![1];

function st(tab: TabName, status: TabStatusKind): ComponentType {
  return function Board() {
    return (
      <QueryProvider>
        <SessionOverride.Provider value={BASE}>
          <div style={{ width: 390, height: 780, display: "flex", flexDirection: "column" }}><TabStatus tab={tab} status={status} /></div>
        </SessionOverride.Provider>
      </QueryProvider>
    );
  };
}
export const hl = st("Home", "loading");
export const he = st("Home", "error");
export const ho = st("Home", "offline");
export const hm = st("Home", "empty");
export const ml = st("Market", "loading");
export const me = st("Market", "error");
export const mo = st("Market", "offline");
export const mm = st("Market", "empty");
export const sl = st("Squad", "loading");
export const se = st("Squad", "error");
export const so = st("Squad", "offline");
export const sm = st("Squad", "empty");
export const ll = st("Leagues", "loading");
export const le = st("Leagues", "error");
export const lo = st("Leagues", "offline");
export const lm = st("Leagues", "empty");
export const cl = st("Club", "loading");
export const ce = st("Club", "error");
export const co = st("Club", "offline");
export const cm = st("Club", "empty");

const WON = { won: true, my: "168/6", opp: "154/8", margin: "won by 14 runs", star: "Kai Brannigan", notes: ["Attack over 15 paid off", "Saved plan used in overs 9 to 10"] };
const LOST = { won: false, my: "141/9", opp: "142/5", margin: "lost by 5 wickets", star: "Dev Okonkwo", notes: ["Slow middle overs cost the chase", "Two wickets fell in over 12"] };
export const lg1 = make(LeaguesScreen, { league: false }, 780);
export const lg2 = make(LeaguesScreen, {}, 780);
export const lg3 = make(LeaguesScreen, { round: 10, won: 6, lost: 3 }, 780);
export const mf1 = make(Lobby, { lineupSaved: true, round: 1, won: 0, lost: 0 });
export const mf2 = make(MatchResult, { phase: "played", round: 1, lastWon: true, summary: WON });
export const mf3 = make(MatchResult, { phase: "played", round: 4, lastWon: true, summary: WON });
export const mf4 = make(MatchResult, { phase: "played", round: 4, lastWon: false, summary: LOST });
export const mf5 = make(Scorecard, { phase: "played", round: 4, lastWon: false, summary: LOST });

const AWAY_RESULTS = ["Won Tomas Okafor for ₹3.3 Cr", "Lost Arjun Veldt: outbid at the last minute", "Won Ravi Santorini for ₹0.9 Cr"];
export const ed1 = make(() => <Welcome notice={{ title: "Your sign-in expired", body: "For safety the code only lasts 10 minutes. Request a new one." }} />, { onboarded: false, league: false, squad: [] }, 780);
export const ed2 = make(() => <Welcome notice={{ title: "You are offline", body: "Connect to the internet to sign in. Your club is saved on our servers." }} />, { onboarded: false, league: false, squad: [] }, 780);
export const ed3 = make(HomeScreen, { round: 7, won: 4, lost: 2, results: AWAY_RESULTS });
export const ed4 = make(Activity, { round: 7, won: 4, lost: 2, results: AWAY_RESULTS });
export const ed5 = make(() => <AccountLocked />, {}, 780);
export const ed6 = make(() => <AccountLocked reason="review" />, {}, 780);
