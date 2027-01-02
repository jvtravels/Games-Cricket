import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { Phone } from "../../ui/kit";
import { Portrait, Comm, OverStrip, Raise } from "../../ui/game";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { legalBowlers, oversText, phaseOf, target, userIsBatting } from "../../game/engine";
import type { Approach, BallEv, Match } from "../../game/types";
import { Btn, Empty, ackBreak, breakAcked, inningsLine, ordinalOver, score, sideName } from "./common";

function Stadium() {
  return (
    <svg aria-hidden viewBox="0 0 360 200" width="100%" style={{ display: "block", borderRadius: 6 }}>
      <defs>
        <radialGradient id="stg" cx="50%" cy="78%" r="70%"><stop offset="0" stopColor="var(--pitch-m)" /><stop offset="1" stopColor="var(--paper)" /></radialGradient>
        <linearGradient id="stc" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--pitch-t)" stopOpacity=".32" /><stop offset="1" stopColor="var(--pitch-t)" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="360" height="200" fill="url(#stg)" />
      <polygon points="40,10 70,10 150,190 20,190" fill="url(#stc)" /><polygon points="290,10 320,10 340,190 210,190" fill="url(#stc)" />
      {[40, 70, 290, 320].map((x) => <rect key={x} x={x - 2} y="4" width="4" height="10" fill="var(--ink)" />)}
      <ellipse cx="180" cy="150" rx="150" ry="34" fill="var(--hero)" stroke="var(--pitch-t)" strokeOpacity=".5" strokeDasharray="4 4" />
      <ellipse cx="180" cy="150" rx="96" ry="20" fill="none" stroke="var(--pitch-t)" strokeOpacity=".35" />
      <rect x="172" y="138" width="16" height="24" rx="2" fill="var(--hero-hi)" />
      {[174, 180, 186].map((x) => <rect key={x} x={x} y="132" width="2" height="12" fill="var(--pitch-x)" />)}
    </svg>
  );
}

const APPROACHES: [Approach, string][] = [["defend", "Defend"], ["balanced", "Balanced"], ["attack", "Attack"]];
const sym = (e: BallEv): "4" | "6" | "W" | "1" | "0" | "2" => (e.wicket ? "W" : e.runs === 4 ? "4" : e.runs === 6 ? "6" : e.runs === 2 ? "2" : e.runs === 1 ? "1" : "0");
const curEvents = (m: Match) => { const n = m.innings[m.cur].balls; return n ? m.events.slice(-n) : []; };

export function InningsSummary({ m, idx }: { m: Match; idx: number }) {
  const i = m.innings[idx]; const xi = i.batting === "user" ? m.userXI : m.oppXI;
  const top = Object.entries(i.bat).map(([k, v]) => ({ p: xi[+k], v })).sort((a, b) => b.v.runs - a.v.runs).slice(0, 3);
  return (
    <div className="raise" style={{ padding: 14, display: "grid", gap: 8 }}>
      <div className="lbl">{sideName(m, i.batting)}, innings {idx + 1}</div>
      <div className="serif num" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>{score(i.runs, i.wkts)} <span style={{ fontSize: 16, color: "var(--muted)" }}>({oversText(i.balls)} ov)</span></div>
      {top.map(({ p, v }) => <div key={p.id} className="row num" style={{ justifyContent: "space-between", fontSize: 13 }}><span>{p.name}</span><span>{v.runs} ({v.balls})</span></div>)}
    </div>
  );
}

export function Live() {
  const { match, policy, playNextOver, simRest } = useGame(useShallow((s) => ({ match: s.match, policy: s.policy, playNextOver: s.playNextOver, simRest: s.simRest })));
  const [, bump] = useState(0);
  const done = match?.status === "done";
  useEffect(() => { if (done) navigate("s37"); }, [done]);
  if (!match)
    return (
      <Phone active="" noTabs>
        <div style={{ padding: "0 0 12px" }}><Stadium /></div><Empty title="No match in progress" text="Start a fixture from the lobby."><Btn label="Go to fixture lobby" onClick={() => navigate("s29")}>Fixture lobby</Btn></Empty>
      </Phone>
    );
  if (done) return <Phone active="" noTabs><Empty title="Match finished" text="Opening the result."><Btn label="Result" onClick={() => navigate("s37")}>Result</Btn></Empty></Phone>;

  const m = match; const inn = m.innings[m.cur]; const bat = inn.batting === "user" ? m.userXI : m.oppXI; const field = inn.batting === "user" ? m.oppXI : m.userXI;
  if (m.cur === 1 && inn.balls === 0 && !breakAcked(m.id))
    return (
      <Phone active="" noTabs>
        <div className="serif" style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>Innings break</div>
        <InningsSummary m={m} idx={0} />
        <Raise glow style={{ padding: 14, display: "grid", gap: 10 }}>
          <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{sideName(m, inn.batting)} need {target(m)} to win</div>
          <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>Required rate {(((target(m) ?? 0) / 120) * 6).toFixed(2)} an over</div>
          <Btn label="Start second innings" onClick={() => { ackBreak(m.id); bump((x) => x + 1); }}>Start second innings</Btn>
        </Raise>
      </Phone>
    );

  const tgt = target(m); const over = Math.floor(inn.balls / 6);
  const ev = curEvents(m); const lastOverNo = inn.balls ? Math.floor((inn.balls - 1) / 6) : -1;
  const lastOver = ev.filter((e) => e.over === lastOverNo);
  const need = tgt ? tgt - inn.runs : 0; const left = 120 - inn.balls;
  const bt = [inn.striker, inn.nonStriker];
  const lb = inn.lastBowler ? field.find((p) => p.id === inn.lastBowler) : undefined; const lbl = lb ? inn.bowl[lb.id] : undefined;
  const chasing = userIsBatting(m) ? "Marlow XI" : m.oppName;
  return (
    <Phone active="" noTabs>
      <div className="card" style={{ padding: "12px 16px", background: "linear-gradient(160deg,var(--hero-hi),var(--hero) 60%,var(--hero-lo))", color: "var(--on-pitch)", border: 0, marginTop: 4 }}>
        <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
          <span className="chip live">Live, over {oversText(inn.balls)}</span>
          <span style={{ fontSize: 12, opacity: 0.85, textAlign: "right" }}>{tgt ? `${chasing} chasing ${tgt}` : `${sideName(m, inn.batting)} batting first`}</span>
        </div>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
          <div className="serif num" style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.05 }} aria-label={`Score ${inn.runs} for ${inn.wkts}, ${oversText(inn.balls)} overs`}>{score(inn.runs, inn.wkts)}<span style={{ fontSize: 16, opacity: 0.8 }}> ({oversText(inn.balls)})</span></div>
          {tgt && <div style={{ textAlign: "right", paddingBottom: 6 }}><div className="serif num" style={{ fontSize: 20, fontWeight: 800 }}>Need {need} off {left}</div><div className="num" style={{ fontSize: 12, opacity: 0.85 }}>Required rate {left ? ((need / left) * 6).toFixed(2) : "-"}</div></div>}
        </div>
        <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>{m.tossText}</div>
      </div>
      <OverStrip label={lastOverNo >= 0 ? `Over ${lastOverNo + 1}` : "Over 1"} balls={lastOver.map((e) => (e.wicket ? "W" : String(e.runs)))} />
      <div className="row" style={{ gap: 10 }}>
        {bt.map((k, n) => { const p = bat[k]; const l = inn.bat[k]; return (
          <Raise key={n} style={{ flex: 1, padding: 8 }}>
            <div className="row" style={{ gap: 8 }}><Portrait n={p.name} size={40} /><div style={{ minWidth: 0 }}><div className="serif" style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.1 }}>{p.name.split(" ").pop()}{n === 0 ? "*" : ""}</div><div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{l.runs} off {l.balls}</div></div></div>
          </Raise>
        ); })}
      </div>
      {lb && lbl && <div className="card row num" style={{ padding: "8px 12px", justifyContent: "space-between", fontSize: 13 }}><span>Bowling: {lb.name}</span><span>{oversText(lbl.balls)}-{lbl.runs}-{lbl.wkts}</span></div>}
      <div style={{ display: "grid", gap: 8 }} aria-label="Commentary" aria-live="polite">
        {ev.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No balls bowled yet.</div>}
        {[...ev].reverse().slice(0, 12).map((e, i) => <Comm key={ev.length - i} ov={`${e.over}.${e.ball}`} r={sym(e)} text={e.text} />)}
      </div>
      <div style={{ flex: 1 }} />
      <Decision key={`${m.cur}-${inn.balls}`} m={m} over={over} defaultApproach={policy[phaseOf(over)]} onPlay={(d) => playNextOver(d)} onSim={simRest} />
    </Phone>
  );
}

function Decision({ m, over, defaultApproach, onPlay, onSim }: { m: Match; over: number; defaultApproach: Approach; onPlay: (d: { approach: Approach; bowlerId?: string } | null) => void; onSim: () => void }) {
  const batting = userIsBatting(m); const inn = m.innings[m.cur];
  const bowlers = batting ? [] : legalBowlers(m);
  const [approach, setApproach] = useState<Approach>(defaultApproach);
  const [bowlerId, setBowlerId] = useState<string | undefined>(bowlers[0]?.id);
  return (
    <Raise glow style={{ padding: 14, display: "grid", gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Plan over {ordinalOver(inn.balls)}</div>
        <span className="chip">{batting ? "You are batting" : "You are bowling"}</span>
      </div>
      {!batting && (
        <div style={{ display: "grid", gap: 6 }} role="radiogroup" aria-label="Choose bowler">
          <div className="lbl">Bowler</div>
          {bowlers.map((p) => { const l = inn.bowl[p.id]; const sel = p.id === bowlerId; return (
            <button key={p.id} type="button" role="radio" aria-checked={sel} aria-label={`${p.name}, ${l ? `${oversText(l.balls)} overs, ${l.runs} runs, ${l.wkts} wickets` : "not bowled yet"}`} onClick={() => setBowlerId(p.id)}
              className="row num" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", display: "flex", justifyContent: "space-between", minHeight: 44, padding: "0 12px", borderRadius: 6, border: `1.5px solid ${sel ? "var(--pitch)" : "var(--line)"}`, background: sel ? "var(--pitch-d)" : "transparent", fontSize: 14 }}>
              <span style={{ fontWeight: 700 }}>{p.name}</span><span style={{ color: "var(--muted)" }}>{l ? `${oversText(l.balls)}-${l.runs}-${l.wkts}` : "0-0-0"}</span>
            </button>
          ); })}
        </div>
      )}
      <div className="lbl">{batting ? "Batting approach" : "Field approach"}</div>
      <div className="row" style={{ gap: 8 }}>
        {APPROACHES.map(([k, label]) => { const sel = approach === k; return (
          <button key={k} type="button" className="btn" aria-pressed={sel} aria-label={`${label} approach`} onClick={() => setApproach(k)} style={{ flex: 1, minHeight: 48, padding: 0, background: sel ? "var(--pitch)" : "transparent", color: sel ? "var(--on-pitch)" : "var(--ink)", borderColor: sel ? "var(--pitch)" : "var(--line)" }}>{label}</button>
        ); })}
      </div>
      <Btn label="Play over" onClick={() => onPlay({ approach, bowlerId: batting ? undefined : bowlerId })}>Play over</Btn>
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="s" grow label="Use my saved plan" onClick={() => onPlay(null)}>Use my saved plan</Btn>
        <Btn kind="s" grow label="Simulate to end of match" onClick={onSim}>Sim to end</Btn>
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center" }}>You choose the plan for each over. You never control single deliveries.</div>
    </Raise>
  );
}

export { inningsLine };
