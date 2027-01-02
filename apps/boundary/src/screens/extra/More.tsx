import { useState } from "react";
import { Phone, Cr, Coins } from "../../ui/kit";
import { Portrait, tierOf } from "../../ui/game";
import { Crest, CREST_PAL } from "../../ui/GroupSquad";
import { navigate } from "../../nav";
import { useGame, standings } from "../../store";
import { Btn, Empty, MAX_ROUND, USER_ID, clubName, userFixture } from "../match/common";
import { Back, Off, Picker, Row, usePlayer } from "./parts";

const Stat = ({ l, v }: { l: string; v: number | string }) => <div className="raise" style={{ padding: 10, textAlign: "center" }}><div className="serif num" style={{ fontSize: 26, fontWeight: 800 }}>{v}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{l}</div></div>;
const Chev = () => <span style={{ color: "var(--pitch-t)", fontSize: 20 }}>›</span>;

export function Profile() {
  const { p } = usePlayer(); const lineup = useGame((s) => s.savedLineup); const t = tierOf(p.ovr); const inXi = lineup.xi.includes(p.id);
  return (
    <Phone active="Squad" title="Player profile" sub={p.name}>
      <Back to="squad" label="Back to squad" />
      <Picker />
      <div className="raise" style={{ padding: 14, display: "flex", gap: 14, alignItems: "center" }}>
        <Portrait n={p.name} size={88} />
        <div style={{ flex: 1 }}><div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>{p.name}</div><div style={{ color: "var(--muted)", fontSize: 13 }}>{p.role}, age {p.age}</div><span className="chip" style={{ marginTop: 6, background: t.c, color: t.ink, borderColor: t.c }}>{t.name}</span></div>
        <div className="serif num" style={{ fontSize: 44, fontWeight: 800 }} aria-label={`Rating ${p.ovr}`}>{p.ovr}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}><Stat l="Batting" v={p.bat} /><Stat l="Bowling" v={p.bowl} /><Stat l="Potential" v={p.pot} /></div>
      <Row><span>Match status</span><b>{inXi ? "In your XI" : "On the bench"}</b></Row>
      <div className="row" style={{ gap: 8 }}><Btn kind="s" grow label="Open lineup" onClick={() => navigate("s18")}>Lineup</Btn><Btn kind="s" grow label="Training" onClick={() => navigate("s17")}>Training</Btn></div>
    </Phone>
  );
}

export function Train() {
  const { p } = usePlayer();
  return (
    <Phone active="Squad" title="Training" sub={p.name}>
      <Back to="s16" label="Back to profile" />
      <Picker />
      <div className="raise" style={{ padding: 12, display: "grid", gap: 6 }}><div className="row" style={{ justifyContent: "space-between" }}><span>Rating now</span><b className="num">{p.ovr}</b></div><div className="row" style={{ justifyContent: "space-between" }}><span>Potential</span><b className="num">{p.pot}</b></div></div>
      <Off title="Training is not open yet" why="Training changes ratings, so it ships with a new engine version and balancing tests. It will never be paid." to="s16" toLabel="Back to profile" />
    </Phone>
  );
}

export function Sell() {
  const { p, squad } = usePlayer(); const lineup = useGame((s) => s.savedLineup); const inXi = lineup.xi.includes(p.id);
  return (
    <Phone active="Squad" title="Sell or release" sub={p.name}>
      <Back to="squad" label="Back to squad" />
      <Picker />
      <Row><span>{p.name}, {p.role}</span><b className="num">{p.ovr}</b></Row>
      {inXi
        ? <Empty title="In your XI" text="Starters cannot be sold or released. Move the player to the bench in your lineup first."><Btn kind="s" label="Open lineup" onClick={() => navigate("s18")}>Open lineup</Btn></Empty>
        : squad.length <= 16
          ? <Empty title="Squad is at the minimum" text="You need at least 16 players. Sign a player in the market first."><Btn kind="s" label="Open market" onClick={() => navigate("market")}>Open market</Btn></Empty>
          : <Off title="Selling opens with the online market" why="Reserve, fee and release are decided by the server so both sides see the same price. Nothing is sold on this device." to="market" toLabel="Open market" />}
    </Phone>
  );
}

export function Listings() {
  return (
    <Phone active="Market" title="My listings" sub="Players you have for sale">
      <Back to="market" label="Back to market" />
      <Empty title="No listings" text="You have not listed anyone. Listings open with the online market." ><Btn kind="s" label="Open market" onClick={() => navigate("market")}>Open market</Btn></Empty>
    </Phone>
  );
}

export function Transfers() {
  const won = useGame((s) => s.listings).filter((l) => l.status === "won");
  return (
    <Phone active="Market" title="Transfers" sub="Signed players and prices">
      <Back to="market" label="Back to market" />
      {won.length === 0 && <Empty title="No transfers yet" text="Players you win at auction appear here with the final price." />}
      {won.map((l) => <Row key={l.id} onClick={() => navigate("s11")} label={`${l.player.name}, signed for CR ${l.finalPrice}`}><span><b>{l.player.name}</b>, {l.player.role}</span><span className="num" style={{ fontWeight: 800 }}>CR {l.finalPrice}</span></Row>)}
    </Phone>
  );
}

export function Discover() {
  const { clubs } = useGame();
  return (
    <Phone active="Leagues" title="Find a league" sub="Public rooms">
      <Back to="leagues" />
      <Row onClick={() => navigate("s25")} label="Harbour Premier, your league. Open"><span><b>Harbour Premier</b><br /><span style={{ fontSize: 12, color: "var(--muted)" }}>{clubs.length} of {clubs.length} clubs, full</span></span><span className="chip">Joined</span></Row>
      <Empty title="No other rooms here" text="Open rooms from other managers appear when you are signed in online. Full or ineligible rooms say why." />
      <Btn kind="s" label="Create a league" onClick={() => navigate("s23")}>Create a league</Btn>
    </Phone>
  );
}

const CAPS = [4, 6, 8, 10]; const PLAYOFF = ["None", "Top 2", "Top 4"]; const CAD = ["One round a day", "One round a week"];
const ChipPicker = ({ items, v, set, label }: { items: (string | number)[]; v: number; set: (i: number) => void; label: string }) => (
  <div role="group" aria-label={label} className="row" style={{ gap: 8, flexWrap: "wrap" }}>{items.map((x, i) => <button key={x} type="button" className="chip" aria-pressed={i === v} onClick={() => set(i)} style={{ height: 44, cursor: "pointer", background: i === v ? "var(--pitch)" : undefined, color: i === v ? "var(--on-pitch)" : undefined }}>{x}</button>)}</div>
);

export function Create() {
  const [name, setName] = useState(""); const [cap, setCap] = useState(6); const [po, setPo] = useState(1); const [cad, setCad] = useState(0); const [pub, setPub] = useState(true);
  const rounds = (cap - 1) * 2; const days = cad === 0 ? rounds : rounds * 7;
  return (
    <Phone active="Leagues" title="Create league" sub="Free to join">
      <Back to="leagues" />
      <label htmlFor="ln" className="lbl">League name</label>
      <input id="ln" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="Harbour Cup" style={{ width: "100%", boxSizing: "border-box", height: 48, borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: "0 12px", fontSize: 16 }} />
      <div className="lbl">Clubs</div><ChipPicker items={CAPS} v={CAPS.indexOf(cap)} set={(i) => setCap(CAPS[i])} label="Clubs" />
      <div className="lbl">Pace</div><ChipPicker items={CAD} v={cad} set={setCad} label="Pace" />
      <div className="lbl">Playoffs</div><ChipPicker items={PLAYOFF} v={po} set={setPo} label="Playoffs" />
      <div className="lbl">Who can join</div><ChipPicker items={["Public", "Invite only"]} v={pub ? 0 : 1} set={(i) => setPub(i === 0)} label="Visibility" />
      <div className="raise" style={{ padding: 12, fontSize: 13 }}>Schedule preview: <b>{rounds} rounds</b>, {cap / 2} matches each, about <b>{days} {days === 1 ? "day" : "days"}</b> before playoffs. Every club plays each other twice.</div>
      <Btn label="Create league" disabled={name.trim().length < 3} onClick={() => useGame.getState().say("Creating leagues needs the online service")}>Create league</Btn>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Entry is free. Creating a room needs you to be signed in online; your choices stay on screen until then.</div>
    </Phone>
  );
}

export function Invite() {
  const { clubs } = useGame();
  return (
    <Phone active="Leagues" title="Clubs in league" sub="Harbour Premier">
      <Back to="s25" label="Back to season" />
      {clubs.map((c, i) => <Row key={c.id}><span className="row" style={{ gap: 10 }}><Crest n={c.name} size={32} tone={c.user ? useGame.getState().crest : i + 1} /><b>{c.name}</b></span>{c.user && <span className="chip">You</span>}</Row>)}
      <Empty title="Invite links" text="This league is full. Links, expiry and commissioner tools appear for online leagues with open places." />
    </Phone>
  );
}

export function Season() {
  const { clubs, fixtures, round } = useGame(); const t = standings(clubs, fixtures); const pos = t.findIndex((r) => r.user) + 1; const fx = userFixture(fixtures, round);
  const over = round > MAX_ROUND;
  return (
    <Phone active="Leagues" title="Harbour Premier" sub={over ? "Season finished" : `Round ${round} of ${MAX_ROUND}`}>
      <Back to="leagues" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}><Stat l="Position" v={`${pos}/${t.length}`} /><Stat l="Points" v={t[pos - 1]?.pts ?? 0} /><Stat l="Played" v={t[pos - 1]?.p ?? 0} /></div>
      {fx && !over && <Row onClick={() => navigate("s29")} label="Open next fixture"><span>Next: <b>{clubName(clubs, fx.home)} v {clubName(clubs, fx.away)}</b></span><Chev /></Row>}
      <div className="row" style={{ gap: 8 }}><Btn kind="s" grow label="Table" onClick={() => navigate("s27")}>Table</Btn><Btn kind="s" grow label="Calendar" onClick={() => navigate("s26")}>Calendar</Btn></div>
      <div className="lbl">Rules (fixed for the season)</div>
      <div className="raise" style={{ padding: 12, fontSize: 13, display: "grid", gap: 4 }}><span>20 overs a side, T20.</span><span>Win 2 points, tie 1. Net run rate splits ties.</span><span>Free entry. No playoffs in this league.</span></div>
      <Row onClick={() => navigate("s24")} label="Clubs in league"><span>Clubs in league</span><Chev /></Row>
      <Row onClick={() => navigate("s28")} label="Playoff bracket"><span>Playoff bracket</span><Chev /></Row>
    </Phone>
  );
}

export function Bracket() {
  return (
    <Phone active="Leagues" title="Playoffs" sub="Harbour Premier">
      <Back to="s25" label="Back to season" />
      <Empty title="No playoffs in this league" text="This league is decided by the table alone. Leagues created with Top 2 or Top 4 playoffs show their bracket here."><Btn kind="s" label="Open table" onClick={() => navigate("s27")}>Open table</Btn></Empty>
    </Phone>
  );
}

export function Toss() {
  const m = useGame((s) => s.match);
  return (
    <Phone active="Leagues" title="Toss" sub="Decided by the engine" noTabs>
      <Back to={m ? "live" : "s29"} label={m ? "Back to match" : "Fixture lobby"} />
      {m ? <div className="raise" style={{ padding: 16 }}><div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>{m.tossText}</div><div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>The toss is drawn by the server in online matches. You do not choose it here.</div></div>
        : <Empty title="No match yet" text="The toss happens when a fixture starts." />}
    </Phone>
  );
}

const Plan = ({ side }: { side: "Batting" | "Bowling" }) => {
  const pol = useGame((s) => s.policy);
  return (
    <Phone active="Squad" title={`${side} plan`} sub="Saved preferences, not deliveries">
      <Back to="squad" />
      {([["Powerplay", pol.pp], ["Middle overs", pol.mid], ["Death overs", pol.death]] as const).map(([l, a]) => <Row key={l}><span>{l}</span><b style={{ textTransform: "capitalize" }}>{a}</b></Row>)}
      <div style={{ fontSize: 13, color: "var(--muted)" }}>One plan covers batting and bowling. You pick an approach for each phase; the engine plays the balls.</div>
      <Btn label="Edit match plan" onClick={() => navigate("s20")}>Edit match plan</Btn>
    </Phone>
  );
};
export const Bat = () => <Plan side="Batting" />;
export const Bowl = () => <Plan side="Bowling" />;

// The Impact Player rule as match engine v3 plays it. Each line matches a check in engine.impact / valid_xi.
const IMPACT_RULES: [string, string][] = [
  ["Five nominees", "Your saved line-up names an XI and 5 Impact nominees from outside it. They are fixed before the toss."],
  ["Once per match", "Each side may make one Impact substitution. It is optional."],
  ["End of an over", "You can make it at the end of any over, including before your innings starts. It can't happen mid-over."],
  ["Who can go out", "Anyone in your XI except the two batters at the crease. The player taken out takes no further part."],
  ["Balance stays", "After the swap your XI must still have a wicketkeeper and 5 bowling options."],
  ["Only 11 bat", "If the player taken out has already batted, the Impact Player does not bat. Otherwise they take that batting slot."],
  ["Full quota", "The Impact Player can bowl their own 4 overs, however many the player taken out bowled."],
  ["Overseas limit", "At most 4 overseas players may be in your XI. If your starting XI already has 4, the Impact Player must be from your country."],
];

export function Impact() {
  return (
    <Phone active="Leagues" title="Impact substitute" noTabs>
      <Back to="live" label="Back to match" />
      <div className="card" style={{ padding: "10px 12px", display: "grid", gap: 10 }}>
        {IMPACT_RULES.map(([h, t]) => (
          <div key={h} style={{ display: "grid", gap: 2 }}>
            <b style={{ fontSize: 14 }}>{h}</b>
            <span style={{ fontSize: 13, color: "var(--muted)" }}>{t}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Inspired by T20 franchise cricket. Unlike some real competitions, this game keeps a wicketkeeper and 5 bowling options after the swap, and only allows it at the end of an over.</div>
      <Btn label="Back to match" onClick={() => navigate("live")}>Back to match</Btn>
    </Phone>
  );
}

export function Queue() {
  const m = useGame((s) => s.match);
  return (
    <Phone active="Leagues" title="Next over" noTabs>
      <Back to={m ? "live" : "s29"} label={m ? "Back to match" : "Fixture lobby"} />
      <Empty title={m ? "Choose it on the live screen" : "No match in progress"} text={m ? "Pick the approach and bowler for the next over from the live match screen." : "Start a fixture to plan overs."}>
        <Btn label={m ? "Open live match" : "Fixture lobby"} onClick={() => navigate(m ? "live" : "s29")}>{m ? "Open live match" : "Fixture lobby"}</Btn>
      </Empty>
    </Phone>
  );
}

export function Shop() {
  const crest = useGame((s) => s.crest); const club = useGame((s) => s.clubName); const setClub = useGame((s) => s.setClub); const city = useGame((s) => s.city);
  return (
    <Phone active="Club" title="Club colours" sub="Free cosmetics">
      <Back to="club" />
      <div className="raise" style={{ padding: 14, display: "flex", justifyContent: "center" }}><Crest n={club} size={96} tone={crest} /></div>
      <div role="radiogroup" aria-label="Crest colour" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
        {CREST_PAL.map((_, i) => (
          <button key={i} type="button" role="radio" aria-checked={i === crest} aria-label={`Colour ${i + 1}${i === crest ? ", equipped" : ""}`} onClick={() => setClub({ name: club, city, crest: i })} className="raise" style={{ appearance: "none", font: "inherit", color: "inherit", boxSizing: "border-box", cursor: "pointer", display: "grid", placeItems: "center", minHeight: 72, borderRadius: 6, border: i === crest ? "2px solid var(--pitch-t)" : "1px solid var(--line)" }}>
            <Crest n={club} size={44} tone={i} />{i === crest && <span style={{ fontSize: 12, fontWeight: 700 }}>Equipped</span>}
          </button>
        ))}
      </div>
      <Empty title="Paid items are off" text="Colours are free. A store for other cosmetics is off and will never sell rating or tactical advantage." />
    </Phone>
  );
}

export function Buy() {
  return (<Phone active="Club" title="Buy credits" noTabs><Back to="club" /><Off title="Not available" why="Purchases are switched off. CR cannot be bought, and there is no paid advantage." /></Phone>);
}

export function Earn() {
  const { ledger, lastReward, coins, cr } = useGame();
  const rewards = ledger.filter((e) => e.delta > 0 && e.memo !== "Starting grant").slice(-6).reverse();
  return (
    <Phone active="Club" title="Earn Coins" sub="Match and league rewards">
      <Back to="club" />
      <div className="row" style={{ gap: 8 }}><Cr v={cr} big /><Coins v={coins} big /></div>
      <Row><span>Last match reward</span><b className="num">{lastReward ? `+${lastReward}` : "None yet"}</b></Row>
      {rewards.map((e) => <Row key={e.id}><span>{e.memo}</span><b className="num">+{e.delta} {e.cur === "CR" ? "CR" : "Coins"}</b></Row>)}
      <Empty title="Optional ads are unavailable" text="No ads are shown here. Rewards come from playing matches and are checked by the server online." />
    </Phone>
  );
}

export function Offers() {
  return (<Phone active="Club" title="Offers" noTabs><Back to="club" /><Off title="No offers" why="Sponsor offers are off by default. If they open, each shows who it is from and its terms, and none costs anything to enter." /></Phone>);
}
export function Claim() {
  return (<Phone active="Club" title="Claim voucher" noTabs><Back to="s45" label="Back to offers" /><Off title="Nothing to claim" why="Voucher claims are off. They open only with approved terms and never require paying to enter." to="s45" toLabel="Back to offers" /></Phone>);
}
