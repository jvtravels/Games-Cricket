import type { Approach, BallEv, Decision, Innings, Match, Player, Policy } from "./types";
import { rand } from "./rng";

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const phaseOf = (over: number): keyof Policy => (over < 6 ? "pp" : over < 15 ? "mid" : "death");
export const isBowler = (p: Player) => p.bowl >= 50;
const blank = (batting: "user" | "opp"): Innings => ({
  batting, runs: 0, wkts: 0, balls: 0, striker: 0, nonStriker: 1, next: 2,
  bat: { 0: { runs: 0, balls: 0, fours: 0, sixes: 0 }, 1: { runs: 0, balls: 0, fours: 0, sixes: 0 } },
  bowl: {}, overs: [], done: false,
});

export function newMatch(o: { id: string; round: number; seed: number; oppName: string; userXI: Player[]; oppXI: Player[] }): Match {
  const userWins = rand(o.seed, 9001) < 0.5;
  const userBatsFirst = rand(o.seed, 9002) < 0.5;
  return {
    ...o, n: 0, userBatsFirst, cur: 0, status: "live", events: [],
    tossText: `${userWins ? "You" : o.oppName} won the toss and chose to ${(userWins ? userBatsFirst : !userBatsFirst) ? "bat" : "bowl"}.`,
    innings: [blank(userBatsFirst ? "user" : "opp")],
  };
}
const xiOf = (m: Match, side: "user" | "opp") => (side === "user" ? m.userXI : m.oppXI);

export function aiBowler(m: Match, inn: Innings, fielding: "user" | "opp"): string {
  const xi = xiOf(m, fielding);
  const ok = xi.filter((p) => isBowler(p) && (inn.bowl[p.id]?.balls ?? 0) < 24 && p.id !== inn.lastBowler);
  const pool = ok.length ? ok : xi.filter((p) => (inn.bowl[p.id]?.balls ?? 0) < 24 && p.id !== inn.lastBowler);
  const list = pool.length ? pool : xi;
  const r = rand(m.seed, m.n + 5000);
  return [...list].sort((a, b) => b.bowl - a.bowl)[Math.min(list.length - 1, Math.floor(r * r * list.length))].id;
}
export function legalBowlers(m: Match): Player[] {
  const inn = m.innings[m.cur]; const fielding = inn.batting === "user" ? "opp" : "user";
  return xiOf(m, fielding).filter((p) => isBowler(p) && (inn.bowl[p.id]?.balls ?? 0) < 24 && p.id !== inn.lastBowler);
}
export const userIsBatting = (m: Match) => m.innings[m.cur].batting === "user";

const WEIGHTS: [number, number][] = [[0, 0.38], [1, 0.37], [2, 0.07], [3, 0.01], [4, 0.12], [6, 0.05]];

function simBall(m: Match, bat: Player, bowl: Player, over: number, ba: Approach, fa: Approach): { runs: number; wicket: boolean } {
  const d = (bat.bat - bowl.bowl) / 100;
  const pw = clamp(0.04 - d * 0.1 + (ba === "attack" ? 0.014 : ba === "defend" ? -0.012 : 0) + (fa === "attack" ? 0.008 : fa === "defend" ? -0.006 : 0) + (over >= 15 ? 0.006 : 0), 0.012, 0.11);
  if (rand(m.seed, m.n++) < pw) return { runs: 0, wicket: true };
  const phase = over < 6 ? 1.1 : over >= 15 ? 1.25 : 1;
  const w = WEIGHTS.map(([r, p]) => {
    let x = p;
    if (r >= 4) x *= (1 + d * 1.5 + (ba === "attack" ? 0.4 : ba === "defend" ? -0.3 : 0) + (fa === "attack" ? 0.12 : fa === "defend" ? -0.1 : 0)) * phase;
    else if (r === 0) x *= 1 - d + (ba === "defend" ? 0.25 : ba === "attack" ? -0.1 : 0) + (fa === "defend" ? 0.1 : 0);
    return Math.max(0.001, x);
  });
  const tot = w.reduce((a, b) => a + b, 0); let u = rand(m.seed, m.n++) * tot;
  for (let i = 0; i < w.length; i++) { u -= w[i]; if (u <= 0) return { runs: WEIGHTS[i][0], wicket: false }; }
  return { runs: 1, wicket: false };
}

export function target(m: Match): number | undefined { return m.cur === 1 ? m.innings[0].runs + 1 : undefined; }

function endInnings(m: Match) {
  const inn = m.innings[m.cur]; inn.done = true;
  if (m.cur === 0) { m.cur = 1; m.innings.push(blank(inn.batting === "user" ? "opp" : "user")); return; }
  const first = m.innings[0], second = m.innings[1];
  const userRuns = first.batting === "user" ? first.runs : second.runs, oppRuns = first.batting === "user" ? second.runs : first.runs;
  m.status = "done";
  if (userRuns === oppRuns) m.result = { winner: "tie", text: "Match tied" };
  else if (second.runs > first.runs) {
    const w = 10 - second.wkts; const win = second.batting;
    m.result = { winner: win, text: `${win === "user" ? "Marlow XI" : m.oppName} won by ${w} wicket${w === 1 ? "" : "s"} (${Math.floor(second.balls / 6)}.${second.balls % 6})` };
  } else {
    const r = first.runs - second.runs; const win = first.batting;
    m.result = { winner: win, text: `${win === "user" ? "Marlow XI" : m.oppName} won by ${r} run${r === 1 ? "" : "s"}` };
  }
}

/** Plays one over (six legal balls) or until the innings ends. decision null = use saved policy / AI. */
export function playOver(m0: Match, decision: Decision | null, policy: Policy): Match {
  const m: Match = structuredClone(m0);
  if (m.status === "done") return m;
  const inn = m.innings[m.cur];
  const batSide = inn.batting, fieldSide = batSide === "user" ? "opp" : "user";
  const over = Math.floor(inn.balls / 6);
  const userBat = batSide === "user";
  const approach = decision?.approach ?? policy[phaseOf(over)];
  const aiApproach: Approach = (() => { const t = target(m); const need = t ? (t - inn.runs) / Math.max(1, 120 - inn.balls) : 0; return t ? (need > 1.8 ? "attack" : need < 1 ? "defend" : "balanced") : phaseOf(over) === "death" ? "attack" : "balanced"; })();
  const ba: Approach = userBat ? approach : aiApproach;
  const fa: Approach = userBat ? "balanced" : approach;
  let bowlerId = !userBat && decision?.bowlerId && legalBowlers(m).some((p) => p.id === decision.bowlerId) ? decision.bowlerId : aiBowler(m, inn, fieldSide);
  const bowler = xiOf(m, fieldSide).find((p) => p.id === bowlerId)!;
  const bat = xiOf(m, batSide);
  inn.lastBowler = bowlerId;
  let orun = 0, owk = 0;
  const tgt = target(m);
  for (let b = 0; b < 6 && !inn.done; b++) {
    const striker = bat[inn.striker];
    const res = simBall(m, striker, bowler, over, ba, fa);
    inn.balls++; inn.runs += res.runs; orun += res.runs;
    const bl = (inn.bowl[bowlerId] ??= { balls: 0, runs: 0, wkts: 0 }); bl.balls++; bl.runs += res.runs;
    const line = inn.bat[inn.striker]; line.balls++;
    const ev: BallEv = { over, ball: b + 1, runs: res.runs, wicket: res.wicket, batter: striker.name, bowler: bowler.name, text: "" };
    if (res.wicket) {
      inn.wkts++; owk++; bl.wkts++; line.out = `b ${bowler.name.split(" ").pop()}`;
      ev.text = `OUT! ${striker.name} b ${bowler.name.split(" ").pop()}`;
      if (inn.wkts >= 10 || inn.next >= bat.length) inn.done = true;
      else { inn.striker = inn.next; inn.bat[inn.next] = { runs: 0, balls: 0, fours: 0, sixes: 0 }; inn.next++; }
    } else {
      line.runs += res.runs; if (res.runs === 4) line.fours++; if (res.runs === 6) line.sixes++;
      ev.text = res.runs === 0 ? "Dot ball" : res.runs === 4 ? `FOUR, ${striker.name}` : res.runs === 6 ? `SIX, ${striker.name}` : `${res.runs} run${res.runs > 1 ? "s" : ""}`;
      if (res.runs % 2 === 1) [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
    }
    m.events.push(ev);
    if (tgt && inn.runs >= tgt) inn.done = true;
    if (inn.balls >= 120) inn.done = true;
  }
  if (inn.balls % 6 === 0) [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
  inn.overs.push({ over, runs: orun, wkts: owk, bowler: bowler.name, approach });
  if (inn.done) endInnings(m);
  return m;
}

export function simToEnd(m0: Match, policy: Policy): Match { let m = m0; while (m.status !== "done") m = playOver(m, null, policy); return m; }
export const oversText = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;
export const DEFAULT_POLICY: Policy = { pp: "attack", mid: "balanced", death: "attack" };
