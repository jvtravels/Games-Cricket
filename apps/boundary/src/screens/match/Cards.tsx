import { useShallow } from "zustand/react/shallow";
import { Phone } from "../../ui/kit";
import { Raise } from "../../ui/game";
import { back, navigate } from "../../nav";
import { useGame } from "../../store";
import { oversText, target } from "../../game/engine";
import type { Match } from "../../game/types";
import { Btn, Empty, ackBreak, inningsLine, sideName } from "./common";
import { InningsSummary } from "./Live";

const useM = () => useGame(useShallow((s) => ({ match: s.match, lastMatch: s.lastMatch })));

function BattingCard({ m, idx }: { m: Match; idx: number }) {
  const i = m.innings[idx]; const xi = i.batting === "user" ? m.userXI : m.oppXI;
  const fielders = i.batting === "user" ? m.oppXI : m.userXI;
  const batted = Object.keys(i.bat).map(Number).sort((a, b) => a - b);
  const dnb = xi.map((_, k) => k).filter((k) => !batted.includes(k));
  const f = (n: number) => n.toFixed(2);
  return (
    <div className="card" style={{ padding: "4px 0", overflowX: "auto" }}>
      <div className="row" style={{ justifyContent: "space-between", padding: "10px 12px 4px" }}>
        <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{sideName(m, i.batting)}</div>
        <div className="serif num" style={{ fontSize: 18, fontWeight: 800 }}>{inningsLine(i)}</div>
      </div>
      <table aria-label={`${sideName(m, i.batting)} batting`}>
        <thead><tr><th>Batter</th><th></th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead>
        <tbody>
          {batted.map((k) => { const l = i.bat[k]; const live = !l.out && !i.done; return (
            <tr key={k}><td>{xi[k].name}</td><td style={{ color: "var(--muted)", fontSize: 12 }}>{l.out ?? (live || k === i.striker || k === i.nonStriker ? "not out" : "not out")}</td>
              <td className="num" style={{ fontWeight: 800 }}>{l.runs}</td><td className="num">{l.balls}</td><td className="num">{l.fours}</td><td className="num">{l.sixes}</td></tr>
          ); })}
        </tbody>
      </table>
      {dnb.length > 0 && <div style={{ padding: "8px 12px", fontSize: 12, color: "var(--muted)" }}>Did not bat: {dnb.map((k) => xi[k].name).join(", ")}</div>}
      <table aria-label={`${sideName(m, i.batting === "user" ? "opp" : "user")} bowling`}>
        <thead><tr><th>Bowler</th><th></th><th>O</th><th>R</th><th>W</th><th>Eco</th></tr></thead>
        <tbody>
          {Object.entries(i.bowl).map(([id, l]) => (
            <tr key={id}><td>{fielders.find((p) => p.id === id)?.name ?? id}</td><td></td><td className="num">{oversText(l.balls)}</td><td className="num">{l.runs}</td><td className="num" style={{ fontWeight: 800 }}>{l.wkts}</td><td className="num">{l.balls ? f((l.runs / l.balls) * 6) : "-"}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Scorecard() {
  const { match, lastMatch } = useM();
  const m = match ?? lastMatch;
  if (!m) return <Phone active="Leagues" title="Scorecard"><Empty title="No scorecard yet" text="Play a match to see its scorecard."><Btn label="Fixture lobby" onClick={() => navigate("s29")}>Fixture lobby</Btn></Empty></Phone>;
  return (
    <Phone active="Leagues" title="Scorecard" sub={`Round ${m.round}, Marlow XI v ${m.oppName}`}>
      <div className="row"><Btn kind="g" label="Back" onClick={() => back()}>Back</Btn></div>
      {m.result && <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{m.result.text}</div>}
      {m.innings.map((_, idx) => <BattingCard key={idx} m={m} idx={idx} />)}
    </Phone>
  );
}

export function Break() {
  const { match } = useM();
  if (!match || match.cur < 1)
    return <Phone active="Leagues" title="Innings break"><Empty title="Not at the break" text={match ? "The first innings is still in progress." : "No match in progress."}><Btn label={match ? "Back to live match" : "Fixture lobby"} onClick={() => navigate(match ? "live" : "s29")}>{match ? "Back to live" : "Fixture lobby"}</Btn></Empty></Phone>;
  const m = match; const t = target(m)!; const inn = m.innings[1];
  return (
    <Phone active="Leagues" title="Innings break" sub={`Round ${m.round}`}>
      <InningsSummary m={m} idx={0} />
      <Raise glow style={{ padding: 14, display: "grid", gap: 8 }}>
        <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>{sideName(m, inn.batting)} need {t}</div>
        <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>from 20 overs, required rate {((t / 120) * 6).toFixed(2)}</div>
        <Btn label="Back to live match" onClick={() => { ackBreak(m.id); navigate("live"); }}>Back to live match</Btn>
      </Raise>
      <Btn kind="s" label="First innings scorecard" onClick={() => navigate("s36")}>Scorecard</Btn>
    </Phone>
  );
}
