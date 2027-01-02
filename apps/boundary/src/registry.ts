import type { ComponentType } from "react";
import MobHome from "./ui/Storyboard7";
import MobMarket from "./ui/Storyboard8";
import MobBid from "./ui/Storyboard9";
import MobSquad from "./ui/Storyboard10";
import MobLeagues from "./ui/Storyboard11";
import MobClub from "./ui/Storyboard12";
import MobMatch from "./ui/Storyboard13";
import { S01Welcome, S03SetupClub, S04SetupSquad, S07Activity, S39ClubHistory, S47Settings, S48Support } from "./ui/GroupStart";
import { S09AuctionDetail, S11MyBids, S12SellRelease, S13MyListings, S14Transfers, S16PlayerProfile, S17TrainPlayer } from "./ui/GroupMarket";
import { S18Lineup, S19Order, S20Plan, S54Captain, S22Discover, S23Create, S24Invite } from "./ui/GroupSquad";
import { S25Season, S26Calendar, S27Table, S28Bracket, S29Lobby, S30Toss, S32Bat, S33Bowl } from "./ui/GroupLeague";
import { S34Impact, S35Break, S36Scorecard, S55Queue, S37Result, S38Season, S41Wallet, S42Shop } from "./ui/GroupMatch";
import { S43Buy, S44Earn, S45Promotions, S46Claim } from "./ui/GroupEconomy";
import { STATE_SCREENS } from "./ui/protoStates";
import { OVERRIDES } from "./screens";

type Entry = { name: string; C: ComponentType; group: string };
export const S: Record<string, Entry> = {
  home: { name: "Home", C: MobHome, group: "Tabs" },
  market: { name: "Market", C: MobMarket, group: "Tabs" },
  squad: { name: "Squad", C: MobSquad, group: "Tabs" },
  leagues: { name: "Leagues", C: MobLeagues, group: "Tabs" },
  club: { name: "Club", C: MobClub, group: "Tabs" },
  bid: { name: "Bid", C: MobBid, group: "Market" },
  s09: { name: "Auction detail", C: S09AuctionDetail, group: "Market" },
  s11: { name: "My bids", C: S11MyBids, group: "Market" },
  s12: { name: "Sell or release", C: S12SellRelease, group: "Market" },
  s13: { name: "My listings", C: S13MyListings, group: "Market" },
  watch: { name: "Watchlist", C: S13MyListings, group: "Market" },
  s14: { name: "Transfers", C: S14Transfers, group: "Market" },
  compare: { name: "Compare players", C: S14Transfers, group: "Market" },
  trends: { name: "Market trends", C: S14Transfers, group: "Market" },
  review: { name: "Transfer review", C: S14Transfers, group: "Market" },
  player: { name: "Player details", C: S16PlayerProfile, group: "Market" },
  s16: { name: "Player profile", C: S16PlayerProfile, group: "Market" },
  s17: { name: "Train player", C: S17TrainPlayer, group: "Market" },
  s18: { name: "Lineup", C: S18Lineup, group: "Squad" },
  s19: { name: "Batting order", C: S19Order, group: "Squad" },
  s20: { name: "Match plan", C: S20Plan, group: "Squad" },
  s54: { name: "Captaincy", C: S54Captain, group: "Squad" },
  analysis: { name: "Squad analysis", C: S18Lineup, group: "Squad" },
  lineups: { name: "Saved line-ups", C: S18Lineup, group: "Squad" },
  bowlplan: { name: "Bowlers by phase", C: S20Plan, group: "Squad" },
  superover: { name: "Super Over picks", C: S20Plan, group: "Squad" },
  playbooks: { name: "Playbooks", C: S20Plan, group: "Squad" },
  s22: { name: "Discover leagues", C: S22Discover, group: "Leagues" },
  s23: { name: "Create league", C: S23Create, group: "Leagues" },
  s24: { name: "Invite clubs", C: S24Invite, group: "Leagues" },
  s25: { name: "Season", C: S25Season, group: "Leagues" },
  s26: { name: "Calendar", C: S26Calendar, group: "Leagues" },
  s27: { name: "Table", C: S27Table, group: "Leagues" },
  s28: { name: "Bracket", C: S28Bracket, group: "Leagues" },
  s29: { name: "Fixture lobby", C: S29Lobby, group: "Match" },
  opp: { name: "Opposition report", C: S29Lobby, group: "Match" },
  // Server only: post-match analysis (spec 18) and match history. The prototype falls back to its scorecard and club history.
  mx: { name: "Match analysis", C: S36Scorecard, group: "Match" },
  mh: { name: "Match history", C: S39ClubHistory, group: "Match" },
  s30: { name: "Toss", C: S30Toss, group: "Match" },
  s32: { name: "Batting plan", C: S32Bat, group: "Match" },
  s33: { name: "Bowling plan", C: S33Bowl, group: "Match" },
  live: { name: "Live match", C: MobMatch, group: "Match" },
  s34: { name: "Impact substitution", C: S34Impact, group: "Match" },
  s35: { name: "Innings break", C: S35Break, group: "Match" },
  s55: { name: "Queue next over", C: S55Queue, group: "Match" },
  s36: { name: "Scorecard", C: S36Scorecard, group: "Match" },
  s37: { name: "Fixture result", C: S37Result, group: "Match" },
  s38: { name: "Season result", C: S38Season, group: "Match" },
  s41: { name: "Wallet", C: S41Wallet, group: "Club" },
  s42: { name: "Shop", C: S42Shop, group: "Club" },
  s43: { name: "Buy credits (off)", C: S43Buy, group: "Club" },
  s44: { name: "Earn Coins", C: S44Earn, group: "Club" },
  s45: { name: "Offers", C: S45Promotions, group: "Club" },
  s46: { name: "Claim voucher", C: S46Claim, group: "Club" },
  notifications: { name: "Notifications", C: () => null, group: "Home" },
  s07: { name: "Activity", C: S07Activity, group: "Club" },
  s39: { name: "Club history", C: S39ClubHistory, group: "Club" },
  // Server only (no prototype screen): without a backend the route shows "Not available yet".
  scout: { name: "Scouting", C: () => null, group: "Club" },
  s47: { name: "Settings", C: S47Settings, group: "Club" },
  s48: { name: "Support", C: S48Support, group: "Club" },
  s01: { name: "Welcome", C: S01Welcome, group: "Onboarding" },
  s03: { name: "Set up club", C: S03SetupClub, group: "Onboarding" },
  s04: { name: "Starting squad", C: S04SetupSquad, group: "Onboarding" },
};
for (const [id, e] of Object.entries(STATE_SCREENS)) S[id] = { name: e.name, C: e.C, group: "States" };

for (const [id, C] of Object.entries(OVERRIDES)) if (S[id]) S[id] = { ...S[id], C };

// Ordered rules: first match wins. Tested against short text of the tapped element and its parents.
const RULES: [RegExp, string | ((cur: string) => string | null)][] = [
  [/^Home$/, "home"], [/^Market$/, "market"], [/^Squad$/, "squad"], [/^Leagues$/, "leagues"], [/^Club$/, "club"],
  [/^(Start|Sign in or create account|Get started|Create (my )?club|Continue|Play free|Join the league|Accept squad and enter club)$/i, (c) => (c === "s01" ? "s03" : c === "s03" ? "s04" : c === "s04" ? "home" : null)],
  [/Prepare (match|v )/i, "s29"], [/Plan over|Plan next over|Open live match|Watch live|Join live/i, "live"],
  [/Queue (next )?over/i, "s55"], [/Impact/i, "s34"],
  [/Confirm plan|Confirm toss|Save plan|Save line-?up|Save order|Saved/i, null as never],
  [/Confirm bid|Place your bid|Place bid now/i, "s11"], [/Place bid|Bid CR|Review bid|Raise bid|Rebid/i, "bid"],
  [/My bids/i, "s11"], [/My listings/i, "s13"], [/Transfers?/i, "s14"], [/Sell|Release|List (a )?player/i, "s12"],
  [/Train/i, "s17"], [/Open market|Browse (the )?market|Find a player/i, "market"],
  [/Batting order|Order/i, "s19"], [/Captain/i, "s54"], [/Match plan|Plan settings/i, "s20"], [/Line-?up|Edit XI|Pick XI/i, "s18"],
  [/Batting plan|Bat plan/i, "s32"], [/Bowling plan|Bowl plan/i, "s33"], [/Toss/i, "s30"],
  [/Scorecard/i, "s36"], [/Season result|Final standings/i, "s38"], [/Match result|Result/i, "s37"], [/Innings break/i, "s35"],
  [/Discover/i, "s22"], [/Create (a )?league|New league/i, "s23"], [/Invite/i, "s24"],
  [/Table|Standings/i, "s27"], [/Calendar|Fixtures/i, "s26"], [/Bracket|Playoffs?/i, "s28"], [/Season/i, "s25"],
  [/Wallet|Balance/i, "s41"], [/Shop|Cosmetics/i, "s42"], [/Buy (credits|CR)|Credit packs/i, "s43"], [/Earn/i, "s44"],
  [/Offers|Promotions/i, "s45"], [/Claim/i, "s46"], [/Settings/i, "s47"], [/Support|Help/i, "s48"],
  [/Notifications|Inbox/i, "notifications"], [/Activity/i, "s07"], [/History|Trophies/i, "s39"],
  [/CR \d+/, (c) => (c === "market" ? "s09" : null)],
  [/(Karlsen|Salgado|Nandal|Vela|Okonjo|Okafor|Brandt|Reyes)/, (c) => (c === "market" || c === "s14" ? "s09" : c === "squad" || c === "s18" || c === "s19" ? "s16" : null)],
];

export const route = (t: string, cur: string): string | null => {
  for (const [re, to] of RULES) {
    if (!re.test(t)) continue;
    const id = typeof to === "function" ? to(cur) : to;
    if (id === null) return null;
    if (id && S[id]) return id;
  }
  return null;
};

