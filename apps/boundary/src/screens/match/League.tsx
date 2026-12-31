import { useShallow } from "zustand/react/shallow";
import { Phone } from "../../ui/kit";
import { Trophy3 } from "../../ui/art3d";
import { Crest } from "../../ui/GroupSquad";
import { back, navigate } from "../../nav";
import { standings, useGame } from "../../store";
import type { Fixture } from "../../game/types";
import { Btn, MAX_ROUND, USER_ID, clubName, ord, score, userFixture } from "./common";

const useLeague = () => useGame(useShallow((s) => ({ clubs: s.clubs, fixtures: s.fixtures, round: s.round, match: s.match })));

export function LeaguesHub() {
  const { clubs, fixtures, round, match } = useLeague();
  const table = standings(clubs, fixtures);
  const pos = table.findIndex((r) => r.user) + 1; const me = table[pos - 1];
  const done = round > MAX_ROUND; const fx = userFixture(fixtures, round);
  const opp = fx ? clubName(clubs, fx.home === USER_ID ? fx.away : fx.home) : "";
  return (
    <Phone active="Leagues" title="Leagues" sub="Harbour Premier">
      <div className="raise glow" style={{ padding: 12, display: "grid", gap: 10 }}>
        <div className="row" style={{ gap: 12 }}>
          <Trophy3 size={52} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="serif" style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.1 }}>Harbour Premier</div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>{done ? "Season complete" : `Round ${round} of ${MAX_ROUND}`}</div>
          </div>
          <span className="chip" style={{ flex: "none" }}>{done ? "Final" : "Active"}</span>
        </div>
        <div className="row" style={{ gap: 12, borderTop: "1.5px dashed rgba(255,176,32,.35)", paddingTop: 10 }}>
          <Crest n="Marlow XI" size={30} tone={3} />
          <div className="num" style={{ flex: 1 }}><span className="serif" style={{ fontSize: 26, fontWeight: 800 }}>{ord(pos)}</span> <span style={{ fontSize: 13, color: "var(--muted)" }}>of {table.length}</span></div>
          <span className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{me.pts} pts, NRR {me.nrr.toFixed(2)}</span>
        </div>
      </div>
      <div className="raise" style={{ padding: 14, display: "grid", gap: 10 }}>
        {done ? (
          <>
            <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Season complete</div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>You finished {ord(pos)}.</div>
            <Btn label="Season result" onClick={() => navigate("s38")}>Season result</Btn>
          </>
        ) : (
          <>
            <div className="lbl">Next fixture, round {round}</div>
            <div className="row" style={{ gap: 10 }}>
              <Crest n={opp} size={34} tone={1} />
              <div className="serif" style={{ fontSize: 21, fontWeight: 800, flex: 1 }}>{fx?.home === USER_ID ? "v" : "at"} {opp}</div>
            </div>
            {match
              ? <Btn label="Resume match" onClick={() => navigate("live")}>Resume match</Btn>
              : <Btn label="Prepare match" onClick={() => navigate("s29")}>Prepare match</Btn>}
          </>
        )}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="s" grow label="League table" onClick={() => navigate("s27")}>Table</Btn>
        <Btn kind="s" grow label="Fixture calendar" onClick={() => navigate("s26")}>Calendar</Btn>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="s" grow label="Season details" onClick={() => navigate("s25")}>Season</Btn>
        <Btn kind="s" grow label="Find a league" onClick={() => navigate("s22")}>Find a league</Btn>
      </div>
      <div className="card row" style={{ padding: "10px 12px", gap: 10, borderStyle: "dashed", fontSize: 12, color: "var(--muted)" }}>
        Only one fixture can be live for your club at a time.
      </div>
    </Phone>
  );
}

const resText = (f: Fixture) => {
  const r = f.result!;
  return `${score(r.hRuns, r.hWk)} v ${score(r.aRuns, r.aWk)}`;
};

export function Calendar() {
  const { clubs, fixtures, round } = useLeague();
  const rounds = Array.from({ length: MAX_ROUND }, (_, i) => i + 1);
  return (
    <Phone active="Leagues" title="Calendar" sub="Harbour Premier">
      <div className="row"><Btn kind="g" label="Back to leagues" onClick={() => navigate("leagues")}>Back</Btn></div>
      {rounds.map((r) => (
        <div key={r} className={r === round ? "raise glow" : "raise"} style={{ padding: 12, display: "grid", gap: 8 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Round {r}</div>
            {r === round && <span className="chip live">Next</span>}
            {r < round && <span className="chip">Played</span>}
          </div>
          {fixtures.filter((f) => f.round === r).map((f, i) => {
            const mine = f.home === USER_ID || f.away === USER_ID;
            return (
              <div key={i} className="row" style={{ gap: 8, padding: "8px 10px", borderRadius: 6, background: mine ? "var(--pitch-d)" : "transparent", border: mine ? "1px solid var(--pitch)" : "1px solid transparent", fontSize: 13, justifyContent: "space-between" }} aria-label={`${clubName(clubs, f.home)} versus ${clubName(clubs, f.away)}${f.result ? ", " + resText(f) : ", not played"}`}>
                <span style={{ fontWeight: mine ? 800 : 500 }}>{clubName(clubs, f.home)} v {clubName(clubs, f.away)}</span>
                <span className="num" style={{ color: f.result ? "var(--ink)" : "var(--muted)" }}>{f.result ? resText(f) : "Scheduled"}</span>
              </div>
            );
          })}
        </div>
      ))}
    </Phone>
  );
}

export function Table() {
  const { clubs, fixtures } = useLeague();
  const t = standings(clubs, fixtures);
  return (
    <Phone active="Leagues" title="Table" sub="Harbour Premier">
      <div className="row"><Btn kind="g" label="Back to leagues" onClick={() => navigate("leagues")}>Back</Btn></div>
      <div className="card" style={{ overflowX: "auto" }}>
        <table aria-label="League table">
          <thead><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr></thead>
          <tbody>
            {t.map((r, i) => (
              <tr key={r.id} style={{ background: r.user ? "var(--pitch-d)" : undefined, fontWeight: r.user ? 800 : 400 }} aria-current={r.user ? "true" : undefined}>
                <td className="num">{i + 1}</td><td>{r.name}</td>
                <td className="num">{r.p}</td><td className="num">{r.w}</td><td className="num">{r.l}</td><td className="num">{r.t}</td>
                <td className="num">{r.pts}</td><td className="num">{r.nrr >= 0 ? "+" : ""}{r.nrr.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Win 2 points, tie 1. Ties on points are split by net run rate.</div>
      <Btn kind="s" label="Open calendar" onClick={() => navigate("s26")}>Calendar</Btn>
    </Phone>
  );
}

export function SeasonResult() {
  const { clubs, fixtures, round } = useLeague();
  const t = standings(clubs, fixtures);
  const pos = t.findIndex((r) => r.user) + 1; const me = t[pos - 1];
  if (round <= MAX_ROUND)
    return (
      <Phone active="Leagues" title="Season result" sub="Harbour Premier">
        <div className="card" style={{ padding: 16, display: "grid", gap: 10, borderStyle: "dashed" }}>
          <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Season in progress</div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Round {round} of {MAX_ROUND}. The final table appears after round {MAX_ROUND}.</div>
          <Btn label="Back to leagues" onClick={() => navigate("leagues")}>Leagues</Btn>
        </div>
      </Phone>
    );
  return (
    <Phone active="Leagues" title="Season result" sub="Harbour Premier">
      <div className="raise glow" style={{ padding: 16, display: "grid", gap: 6, textAlign: "center", justifyItems: "center" }}>
        <Trophy3 size={90} />
        <div className="serif num" style={{ fontSize: 56, fontWeight: 800, lineHeight: 1 }}>{ord(pos)}</div>
        <div style={{ fontSize: 13, color: "var(--muted)" }}>of {t.length} clubs</div>
        <div className="num" style={{ fontSize: 14 }}>{me.w} W, {me.l} L, {me.t} T, {me.pts} pts, NRR {me.nrr >= 0 ? "+" : ""}{me.nrr.toFixed(2)}</div>
      </div>
      <div className="card" style={{ padding: 4 }}>
        {t.map((r, i) => (
          <div key={r.id} className="row" style={{ gap: 10, padding: "9px 10px", background: r.user ? "var(--pitch-d)" : "transparent", borderRadius: 6, fontWeight: r.user ? 800 : 500, fontSize: 14 }}>
            <span className="num" style={{ width: 22 }}>{i + 1}</span><span style={{ flex: 1 }}>{r.name}</span><span className="num">{r.pts} pts</span>
          </div>
        ))}
      </div>
      <Btn kind="s" label="Full table" onClick={() => navigate("s27")}>Full table</Btn>
      <Btn kind="g" label="Back" onClick={() => back()}>Back</Btn>
    </Phone>
  );
}
