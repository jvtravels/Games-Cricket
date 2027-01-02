import { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { Phone, Coins } from "../../ui/kit";
import { Burst } from "../../ui/game";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { Btn, Empty, inningsLine, sideName } from "./common";

export function Result() {
  const { match, lastMatch, lastReward, completeMatch } = useGame(useShallow((s) => ({ match: s.match, lastMatch: s.lastMatch, lastReward: s.lastReward, completeMatch: s.completeMatch })));
  const fired = useRef(false);
  const finished = match?.status === "done";
  useEffect(() => { if (finished && !fired.current) { fired.current = true; completeMatch(); } }, [finished, completeMatch]);
  const m = finished ? null : lastMatch; // render from lastMatch once completed
  if (finished) return <Phone active="Leagues" title="Result"><div style={{ color: "var(--muted)" }}>Saving result...</div></Phone>;
  if (!m || !m.result)
    return <Phone active="Leagues" title="Result">{match ? <Empty title="Match in progress" text="The result appears when the match ends."><Btn label="Resume match" onClick={() => navigate("live")}>Resume match</Btn></Empty> : <Empty title="No result yet" text="Play a fixture to see its result."><Btn label="Fixture lobby" onClick={() => navigate("s29")}>Fixture lobby</Btn></Empty>}</Phone>;
  const won = m.result.winner === "user";
  return (
    <Phone active="Leagues" title={m.result.winner === "tie" ? "Match tied" : won ? "Victory" : "Defeat"} sub={`Harbour Premier, round ${m.round}`}>
      <div className="raise glow" style={{ padding: 16, display: "grid", gap: 10, justifyItems: "center", textAlign: "center" }}>
        <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>{m.result.text}</div>
        <div style={{ width: "100%", display: "grid", gap: 6 }}>
          {m.innings.map((i, k) => <div key={k} className="row num" style={{ justifyContent: "space-between", fontSize: 16 }}><span>{sideName(m, i.batting)}</span><span className="serif" style={{ fontWeight: 800, fontSize: 20 }}>{inningsLine(i)}</span></div>)}
        </div>
      </div>
      <div className="raise" style={{ padding: 12, display: "grid", justifyItems: "center" }} aria-label={`Reward: ${lastReward} coins`}>
        <Burst size={170}><div style={{ display: "grid", justifyItems: "center", gap: 6 }}><Coins v={`+${lastReward}`} big /></div></Burst>
      </div>
      <Btn label="Scorecard" onClick={() => navigate("s36")}>Scorecard</Btn>
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="s" grow label="League table" onClick={() => navigate("s27")}>Table</Btn>
        <Btn kind="s" grow label="Home" onClick={() => navigate("home")}>Home</Btn>
      </div>
    </Phone>
  );
}
