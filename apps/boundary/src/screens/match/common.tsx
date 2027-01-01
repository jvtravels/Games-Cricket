import type { Club, Fixture, Innings, Match } from "../../game/types";
import { oversText } from "../../game/engine";

export const USER_ID = "marlow";
export const MAX_ROUND = 10;

export const clubName = (clubs: Club[], id: string) => clubs.find((c) => c.id === id)?.name ?? id;
export const userFixture = (fixtures: Fixture[], round: number) => fixtures.find((f) => f.round === round && (f.home === USER_ID || f.away === USER_ID));
export const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
export const score = (r: number, w: number) => `${r}/${w}`;
export const sideName = (m: Match, side: "user" | "opp") => (side === "user" ? "Marlow XI" : m.oppName);
export const inningsLine = (i: Innings) => `${score(i.runs, i.wkts)} (${oversText(i.balls)})`;
export const ordinalOver = (balls: number) => Math.floor(balls / 6) + 1;

// Innings break acknowledgement, per match id (module level: survives navigating between live and s35).
const acked = new Set<string>();
export const ackBreak = (id: string) => { acked.add(id); };
export const breakAcked = (id: string) => acked.has(id);

export { ActBtn as Btn, Empty } from "../../ui/parts";

export const LINEUP_TEXT: Record<string, string> = {
  size: "Your XI needs exactly 11 players.",
  keeper: "Your XI needs a wicketkeeper.",
  bowlers: "Your XI needs at least 5 bowlers.",
  captain: "Your captain must be in the XI.",
};
