import { useShallow } from "zustand/react/shallow";
import { Phone } from "../../ui/kit";
import { Crest } from "../../ui/GroupSquad";
import { navigate } from "../../nav";
import { lineupIssues, useGame } from "../../store";
import { Btn, Empty, LINEUP_TEXT, MAX_ROUND, USER_ID, clubName, userFixture } from "./common";

export function Lobby() {
  const { clubs, fixtures, round, match, squad, savedLineup, startMatch } = useGame(useShallow((s) => ({ clubs: s.clubs, fixtures: s.fixtures, round: s.round, match: s.match, squad: s.squad, savedLineup: s.savedLineup, startMatch: s.startMatch })));
  if (round > MAX_ROUND)
    return (
      <Phone active="Leagues" title="Fixture lobby">
        <Empty title="Season complete" text="All ten rounds are played."><Btn label="Season result" onClick={() => navigate("s38")}>Season result</Btn></Empty>
      </Phone>
    );
  const fx = userFixture(fixtures, round);
  const home = fx?.home === USER_ID;
  const opp = fx ? clubName(clubs, home ? fx.away : fx.home) : "TBC";
  const issues = lineupIssues(squad, savedLineup);
  const start = () => { if (startMatch()) navigate("live"); };
  return (
    <Phone active="Leagues" title="Fixture lobby" sub={`Harbour Premier, round ${round}`}>
      <div className="raise glow" style={{ padding: 16, display: "grid", gap: 12 }}>
        <div className="row" style={{ justifyContent: "space-around" }}>
          <div style={{ display: "grid", justifyItems: "center", gap: 6 }}><Crest n="Marlow XI" size={52} tone={3} /><div className="serif" style={{ fontWeight: 800, fontSize: 17 }}>Marlow XI</div></div>
          <div className="serif" style={{ fontSize: 22, fontWeight: 800, color: "var(--muted)" }}>v</div>
          <div style={{ display: "grid", justifyItems: "center", gap: 6 }}><Crest n={opp} size={52} tone={1} /><div className="serif" style={{ fontWeight: 800, fontSize: 17 }}>{opp}</div></div>
        </div>
        <div className="div" />
        <div style={{ fontSize: 13, color: "var(--muted)", textAlign: "center" }}>T20, 20 overs a side. {home ? "Home" : "Away"} fixture. Your decisions come at over boundaries.</div>
      </div>
      {match ? (
        <Btn label="Resume match" onClick={() => navigate("live")}>Resume match</Btn>
      ) : issues.length ? (
        <div className="card" style={{ padding: 14, display: "grid", gap: 8, borderColor: "var(--err)", background: "var(--err-bg)" }} role="alert">
          <div className="serif" style={{ fontSize: 18, fontWeight: 800, color: "var(--ink)" }}>Lineup blocks this match</div>
          {issues.map((i) => <div key={i} style={{ fontSize: 13 }}>{LINEUP_TEXT[i]}</div>)}
          <Btn label="Fix lineup" onClick={() => navigate("s18")}>Fix lineup</Btn>
        </div>
      ) : (
        <Btn label="Start match" onClick={start}>Start match</Btn>
      )}
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="s" grow label="Edit lineup" onClick={() => navigate("s18")}>Lineup</Btn>
        <Btn kind="s" grow label="League table" onClick={() => navigate("s27")}>Table</Btn>
      </div>
    </Phone>
  );
}
