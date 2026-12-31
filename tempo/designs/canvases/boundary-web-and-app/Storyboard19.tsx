import { useRef, useState, type ComponentType, type MouseEvent } from "react";
import { Bp, Logo } from "./kit";
import MobHome from "./Storyboard7";
import MobMarket from "./Storyboard8";
import MobBid from "./Storyboard9";
import MobSquad from "./Storyboard10";
import MobLeagues from "./Storyboard11";
import MobClub from "./Storyboard12";
import MobMatch from "./Storyboard13";
import { S01Welcome, S03SetupClub, S04SetupSquad, S07Activity, S39ClubHistory, S47Settings, S48Support } from "./GroupStart";
import { S09AuctionDetail, S11MyBids, S12SellRelease, S13MyListings, S14Transfers, S16PlayerProfile, S17TrainPlayer } from "./GroupMarket";
import { S18Lineup, S19Order, S20Plan, S54Captain, S22Discover, S23Create, S24Invite } from "./GroupSquad";
import { S25Season, S26Calendar, S27Table, S28Bracket, S29Lobby, S30Toss, S32Bat, S33Bowl } from "./GroupLeague";
import { S34Impact, S35Break, S36Scorecard, S55Queue, S37Result, S38Season, S41Wallet, S42Shop } from "./GroupMatch";
import { S43Buy, S44Earn, S45Promotions, S46Claim } from "./GroupEconomy";
import { STATE_SCREENS } from "./protoStates";

// Playable prototype: one phone, tap tabs, buttons and rows to move between screens like the real app.
type Entry = { name: string; C: ComponentType; group: string };
const S: Record<string, Entry> = {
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
  s14: { name: "Transfers", C: S14Transfers, group: "Market" },
  s16: { name: "Player profile", C: S16PlayerProfile, group: "Market" },
  s17: { name: "Train player", C: S17TrainPlayer, group: "Market" },
  s18: { name: "Lineup", C: S18Lineup, group: "Squad" },
  s19: { name: "Batting order", C: S19Order, group: "Squad" },
  s20: { name: "Match plan", C: S20Plan, group: "Squad" },
  s54: { name: "Captaincy", C: S54Captain, group: "Squad" },
  s22: { name: "Discover leagues", C: S22Discover, group: "Leagues" },
  s23: { name: "Create league", C: S23Create, group: "Leagues" },
  s24: { name: "Invite clubs", C: S24Invite, group: "Leagues" },
  s25: { name: "Season", C: S25Season, group: "Leagues" },
  s26: { name: "Calendar", C: S26Calendar, group: "Leagues" },
  s27: { name: "Table", C: S27Table, group: "Leagues" },
  s28: { name: "Bracket", C: S28Bracket, group: "Leagues" },
  s29: { name: "Fixture lobby", C: S29Lobby, group: "Match" },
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
  s07: { name: "Activity", C: S07Activity, group: "Club" },
  s39: { name: "Club history", C: S39ClubHistory, group: "Club" },
  s47: { name: "Settings", C: S47Settings, group: "Club" },
  s48: { name: "Support", C: S48Support, group: "Club" },
  s01: { name: "Welcome", C: S01Welcome, group: "Onboarding" },
  s03: { name: "Set up club", C: S03SetupClub, group: "Onboarding" },
  s04: { name: "Starting squad", C: S04SetupSquad, group: "Onboarding" },
};
for (const [id, e] of Object.entries(STATE_SCREENS)) S[id] = { name: e.name, C: e.C, group: "States" };

// Ordered rules: first match wins. Tested against short text of the tapped element and its parents.
const RULES: [RegExp, string | ((cur: string) => string | null)][] = [
  [/^Home$/, "home"], [/^Market$/, "market"], [/^Squad$/, "squad"], [/^Leagues$/, "leagues"], [/^Club$/, "club"],
  [/^(Start|Get started|Create (my )?club|Continue|Play free|Join the league)$/i, (c) => (c === "s01" ? "s03" : c === "s03" ? "s04" : c === "s04" ? "home" : null)],
  [/Prepare (match|v )/i, "s29"], [/Plan over|Plan next over|Open live match|Watch live|Join live/i, "live"],
  [/Queue (next )?over/i, "s55"], [/Impact/i, "s34"],
  [/Confirm plan|Confirm toss|Save plan|Save lineup|Save order|Saved/i, null as never],
  [/Confirm bid|Place your bid|Place bid now/i, "s11"], [/Place bid|Bid CR|Review bid|Raise bid|Rebid/i, "bid"],
  [/My bids/i, "s11"], [/My listings/i, "s13"], [/Transfers?/i, "s14"], [/Sell|Release|List (a )?player/i, "s12"],
  [/Train/i, "s17"], [/Open market|Browse (the )?market|Find a player/i, "market"],
  [/Batting order|Order/i, "s19"], [/Captain/i, "s54"], [/Match plan|Plan settings/i, "s20"], [/Lineup|Edit XI|Pick XI/i, "s18"],
  [/Batting plan|Bat plan/i, "s32"], [/Bowling plan|Bowl plan/i, "s33"], [/Toss/i, "s30"],
  [/Scorecard/i, "s36"], [/Season result|Final standings/i, "s38"], [/Match result|Result/i, "s37"], [/Innings break/i, "s35"],
  [/Discover/i, "s22"], [/Create (a )?league|New league/i, "s23"], [/Invite/i, "s24"],
  [/Table|Standings/i, "s27"], [/Calendar|Fixtures/i, "s26"], [/Bracket|Playoffs?/i, "s28"], [/Season/i, "s25"],
  [/Wallet|Balance/i, "s41"], [/Shop|Cosmetics/i, "s42"], [/Buy (credits|CR)|Credit packs/i, "s43"], [/Earn/i, "s44"],
  [/Offers|Promotions/i, "s45"], [/Claim/i, "s46"], [/Settings/i, "s47"], [/Support|Help/i, "s48"],
  [/Activity|Notifications|Inbox/i, "s07"], [/History|Trophies/i, "s39"],
  [/CR \d+/, (c) => (c === "market" ? "s09" : null)],
  [/(Karlsen|Salgado|Nandal|Vela|Okonjo|Okafor|Brandt|Reyes)/, (c) => (c === "market" || c === "s14" ? "s09" : c === "squad" || c === "s18" || c === "s19" ? "s16" : null)],
];

const route = (t: string, cur: string): string | null => {
  for (const [re, to] of RULES) {
    if (!re.test(t)) continue;
    const id = typeof to === "function" ? to(cur) : to;
    if (id === null) return null;
    if (id && S[id]) return id;
  }
  return null;
};

export default function Playable() {
  const [hist, setHist] = useState<string[]>(["home"]);
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cur = hist[hist.length - 1];
  const go = (id: string) => setHist((h) => (h[h.length - 1] === id ? h : [...h, id]));
  const back = () => setHist((h) => (h.length > 1 ? h.slice(0, -1) : h));
  const say = (m: string) => { setToast(m); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 2200); };

  const onTap = (e: MouseEvent<HTMLDivElement>) => {
    let el = e.target as HTMLElement | null;
    const root = e.currentTarget;
    let hit = false;
    for (let i = 0; i < 9 && el && el !== root; i++, el = el.parentElement) {
      const t = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!t || t.length > 80) continue;
      const id = route(t, cur);
      if (id && id !== cur) { go(id); hit = true; break; }
      if (id === cur) { hit = true; break; }
    }
    if (!hit) say("Saved in the prototype. Nothing else is linked from here.");
  };

  const { C } = S[cur];
  const groups = Array.from(new Set(Object.values(S).map((s) => s.group)));
  return (
    <Bp style={{ width: 1000, padding: 32, display: "grid", gridTemplateColumns: "390px 1fr", gap: 40, alignItems: "start" }}>
      <style>{`.proto .btn,.proto .row,.proto .card,.proto .raise,.proto nav div,.proto .chip{cursor:pointer}.proto .btn:hover{filter:brightness(1.12)}`}</style>
      <div style={{ position: "relative" }}>
        <div className="proto" onClickCapture={(e) => { e.stopPropagation(); onTap(e); }} style={{ width: 390, height: 844 }}><C /></div>
        {toast && <div role="status" style={{ position: "absolute", left: 24, right: 24, bottom: 96, padding: "12px 14px", borderRadius: 8, background: "#F2F4FA", color: "#0B0C12", fontWeight: 600, fontSize: 14, textAlign: "center" }}>{toast}</div>}
      </div>
      <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
        <div className="row" style={{ justifyContent: "space-between" }}><Logo /><span className="chip gate">Playable prototype</span></div>
        <div className="serif" style={{ fontSize: 34, fontWeight: 800 }}>Tap through the app</div>
        <div style={{ fontSize: 15, color: "var(--muted)", maxWidth: 480 }}>Tabs, buttons and rows move between screens. Use Back or the list to jump. Data is sample data and nothing is saved.</div>
        <div className="row" style={{ gap: 10 }}>
          <span className="btn s" onClick={back} role="button" aria-label="Back" style={{ opacity: hist.length > 1 ? 1 : 0.45 }}>Back</span>
          <span className="btn s" onClick={() => setHist(["home"])} role="button">Restart at Home</span>
          <span className="chip">Now: {S[cur].name}</span>
        </div>
        {groups.map((g) => (
          <div key={g}>
            <div className="lbl" style={{ marginBottom: 6 }}>{g}</div>
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              {Object.entries(S).filter(([, s]) => s.group === g).map(([id, s]) => (
                <span key={id} className="chip" role="button" onClick={() => go(id)} style={{ cursor: "pointer", background: id === cur ? "var(--pitch)" : undefined, color: id === cur ? "#fff" : undefined, borderColor: id === cur ? "var(--pitch)" : undefined }}>{s.name}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Bp>
  );
}
