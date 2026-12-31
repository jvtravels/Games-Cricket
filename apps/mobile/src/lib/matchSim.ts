// PROTOTYPE match feel engine. Client-side and seeded, for design validation only.
// In the real game the server owns RNG, outcomes and the engine version; the client never simulates results.
// Death-over tables below are mock numbers, NOT the V3 engine weights.
export type Intent = 'Safe' | 'Balanced' | 'Attack' | 'Adaptive';
export type Plan = 'Yorkers' | 'Pace off' | 'Spin' | 'Attack field';
export type Kind = '0' | '1' | '2' | '4' | '6' | 'W';
export const KINDS: readonly Kind[] = ['0', '1', '2', '4', '6', 'W'];
export const runsOf = (k: Kind) => (k === 'W' ? 0 : Number(k));

// Probability of each outcome per ball, in KINDS order.
export const BAT: Record<Intent, number[]> = {
  Safe: [0.30, 0.40, 0.14, 0.10, 0.03, 0.03],
  Balanced: [0.25, 0.33, 0.12, 0.17, 0.07, 0.06],
  Attack: [0.20, 0.22, 0.08, 0.20, 0.12, 0.18],
  Adaptive: [0.22, 0.32, 0.11, 0.19, 0.09, 0.07],
};
export const BOWL: Record<Plan, number[]> = {
  Yorkers: [0.30, 0.34, 0.10, 0.12, 0.06, 0.08],
  'Pace off': [0.26, 0.34, 0.12, 0.14, 0.08, 0.06],
  Spin: [0.28, 0.34, 0.12, 0.13, 0.06, 0.07],
  'Attack field': [0.22, 0.26, 0.08, 0.14, 0.10, 0.20],
};

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function playOver(table: number[], seed: number): Kind[] {
  const r = rng(seed);
  return Array.from({ length: 6 }, () => {
    let x = r();
    for (let i = 0; i < table.length; i++) { x -= table[i]; if (x < 0) return KINDS[i]; }
    return '1';
  });
}

export const START = { myRuns: 118, myWkts: 4, myBalls: 90, oppRuns: 122, oppWkts: 3, oppBalls: 96 } as const;

// Whole-match summary used by the win-rate check and by tests.
export function simulate(bat: Intent[], bowl: Plan[], seed: number) {
  let runs: number = START.myRuns, w: number = START.myWkts;
  bat.forEach((c, i) => { if (w >= 10) return; for (const k of playOver(BAT[c], seed + i * 7919)) { if (w >= 10) break; if (k === 'W') w++; else runs += runsOf(k); } });
  const target = runs + 1;
  let o: number = START.oppRuns, ow: number = START.oppWkts, won = true;
  outer: for (let i = 0; i < bowl.length; i++) for (const k of playOver(BOWL[bowl[i]], seed + 100003 + i * 104729)) {
    if (k === 'W') ow++; else o += runsOf(k);
    if (o >= target) { won = false; break outer; }
    if (ow >= 10) break outer;
  }
  return { runs, w, target, o, ow, won };
}
