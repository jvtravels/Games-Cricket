import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { BallEv, Club, Decision, Fixture, FixtureResult, LedgerEntry, Lineup, Listing, Match, Player, Policy } from "./game/types";
import { CLUBS, START_LINEUP, START_SQUAD, genFixtures, genXI } from "./game/seed";
import { DEFAULT_POLICY, newMatch, playOver, simToEnd } from "./game/engine";
import { MAX_SQUAD, applyBid, newListing, rivalTick, type BidError } from "./game/auction";

export const START_CR = 400, START_COINS = 250;
export type LineupIssue = "size" | "keeper" | "bowlers" | "captain";
export function lineupIssues(squad: Player[], l: Lineup): LineupIssue[] {
  const xi = l.xi.map((id) => squad.find((p) => p.id === id)).filter(Boolean) as Player[];
  const out: LineupIssue[] = [];
  if (xi.length !== 11) out.push("size");
  if (!xi.some((p) => p.role === "Wicketkeeper")) out.push("keeper");
  if (xi.filter((p) => p.bowl >= 50).length < 5) out.push("bowlers");
  if (!l.xi.includes(l.captain)) out.push("captain");
  return out;
}

interface State {
  user: { email: string; provider: "email" | "google" } | null; setUser: (u: State["user"]) => void;
  onboarded: boolean; cr: number; coins: number; ledger: LedgerEntry[];
  squad: Player[]; lineup: Lineup; savedLineup: Lineup; policy: Policy; version: number;
  listings: Listing[]; seedN: number; clubName: string; city: string; crest: number; setClub: (c: { name: string; city: string; crest: number }) => void;
  clubs: Club[]; fixtures: Fixture[]; round: number; match: Match | null; lastMatch: Match | null; lastReward: number;
  toast: string | null;
  finish: () => void; reset: () => void; say: (t: string | null) => void;
  reserved: () => number; available: () => number;
  tick: (now: number) => void;
  placeBid: (id: string, max: number) => BidError | "ok";
  setLineup: (l: Lineup) => void; saveLineup: () => boolean; setPolicy: (p: Policy) => void;
  startMatch: () => boolean; playNextOver: (d: Decision | null) => void; simRest: () => void; completeMatch: () => void;
}

const fresh = () => {
  const now = Date.now();
  return {
    cr: START_CR, coins: START_COINS, ledger: [{ id: "l0", t: now, cur: "CR" as const, delta: START_CR, balance: START_CR, memo: "Starting grant" }, { id: "l1", t: now, cur: "COINS" as const, delta: START_COINS, balance: START_COINS, memo: "Starting grant" }],
    squad: START_SQUAD, lineup: START_LINEUP, savedLineup: START_LINEUP, policy: DEFAULT_POLICY, version: 14,
    listings: Array.from({ length: 7 }, (_, k) => newListing(1, k, now, true)), seedN: 1, clubName: "Marlow XI", city: "Marlow Bay", crest: 3,
    clubs: CLUBS, fixtures: genFixtures(), round: 1, match: null as Match | null, lastMatch: null as Match | null, lastReward: 0, toast: null as string | null,
  };
};
const entry = (cur: "CR" | "COINS", delta: number, balance: number, memo: string): LedgerEntry => ({ id: `l${Date.now()}${Math.random().toString(36).slice(2, 6)}`, t: Date.now(), cur, delta, balance, memo });

export const useGame = create<State>()(persist((set, get) => ({
  onboarded: false, user: null, setUser: (user) => set({ user }), ...fresh(),
  finish: () => set({ onboarded: true }),
  setClub: ({ name, city, crest }) => set({ clubName: name, city, crest }),
  reset: () => set({ onboarded: false, user: null, ...fresh() }),
  say: (t) => set({ toast: t }),
  reserved: () => get().listings.filter((l) => l.status === "live" && l.leader === "user").reduce((a, l) => a + l.userMax, 0),
  available: () => get().cr - get().reserved(),

  tick: (now) => {
    const s = get(); let { cr, squad, ledger, seedN } = s; let changed = false;
    const listings = s.listings.map((l0) => {
      let l = rivalTick(l0, now); if (l !== l0) changed = true;
      if (l.status === "live" && now >= l.endsAt) {
        changed = true;
        if (l.leader === "user") {
          cr -= l.current; squad = [...squad, l.player]; ledger = [...ledger, entry("CR", -l.current, cr, `Won auction: ${l.player.name}`)];
          return { ...l, status: "won" as const, finalPrice: l.current };
        }
        return { ...l, status: l.userMax ? ("lost" as const) : ("unsold" as const), finalPrice: l.current };
      }
      return l;
    });
    if (!changed) return;
    let live = listings.filter((l) => l.status === "live").length; let out = listings;
    while (live < 7) { seedN++; out = [...out, newListing(seedN, live, now)]; live++; }
    out = out.filter((l) => l.status === "live" || now - l.endsAt < 10 * 60_000);
    set({ listings: out, cr, squad, ledger, seedN });
  },
  placeBid: (id, max) => {
    const s = get(); const l = s.listings.find((x) => x.id === id); if (!l) return "ended";
    const r = applyBid(l, max, Date.now(), s.available(), s.squad.length);
    if (typeof r === "string") return r;
    set({ listings: s.listings.map((x) => (x.id === id ? r : x)) }); return "ok";
  },

  setLineup: (lineup) => set({ lineup }),
  saveLineup: () => {
    const s = get(); if (lineupIssues(s.squad, s.lineup).length) return false;
    set({ savedLineup: s.lineup, version: s.version + 1 }); return true;
  },
  setPolicy: (policy) => set({ policy }),

  startMatch: () => {
    const s = get(); if (s.match || lineupIssues(s.squad, s.savedLineup).length) return false;
    const fx = s.fixtures.find((f) => f.round === s.round && (f.home === "marlow" || f.away === "marlow")); if (!fx) return false;
    const oppId = fx.home === "marlow" ? fx.away : fx.home; const opp = s.clubs.find((c) => c.id === oppId)!;
    const userXI = s.savedLineup.xi.map((id) => s.squad.find((p) => p.id === id)!);
    set({ match: newMatch({ id: `m${s.round}`, round: s.round, seed: 1000 + s.round * 7919, oppName: opp.name, userXI, oppXI: genXI(s.round * 31 + oppId.length, opp.base) }) }); return true;
  },
  playNextOver: (d) => { const s = get(); if (!s.match) return; set({ match: playOver(s.match, d, s.policy) }); },
  simRest: () => { const s = get(); if (!s.match) return; set({ match: simToEnd(s.match, s.policy) }); },
  completeMatch: () => {
    const s = get(); const m = s.match; if (!m || m.status !== "done" || !m.result) return;
    const fixtures = s.fixtures.map((f) => ({ ...f }));
    const rec = (f: Fixture, res: FixtureResult) => { f.result = res; };
    const user = fixtures.find((f) => f.round === s.round && (f.home === "marlow" || f.away === "marlow"))!;
    const [a, b] = m.innings; const u = a.batting === "user" ? a : b, o = a.batting === "user" ? b : a;
    const uw = m.result.winner === "user" ? "marlow" : m.result.winner === "tie" ? "tie" : (user.home === "marlow" ? user.away : user.home);
    rec(user, user.home === "marlow"
      ? { hRuns: u.runs, hWk: u.wkts, hBalls: u.balls, aRuns: o.runs, aWk: o.wkts, aBalls: o.balls, winner: uw }
      : { hRuns: o.runs, hWk: o.wkts, hBalls: o.balls, aRuns: u.runs, aWk: u.wkts, aBalls: u.balls, winner: uw });
    for (const f of fixtures.filter((f) => f.round === s.round && f !== user)) {
      const hb = s.clubs.find((c) => c.id === f.home)!.base, ab = s.clubs.find((c) => c.id === f.away)!.base;
      const sm = simToEnd(newMatch({ id: "x", round: s.round, seed: 55 + s.round * 101 + f.home.length * 13, oppName: f.away, userXI: genXI(s.round * 17 + f.home.length, hb), oppXI: genXI(s.round * 19 + f.away.length, ab) }), DEFAULT_POLICY);
      const [x, y] = sm.innings; const h = x.batting === "user" ? x : y, w = x.batting === "user" ? y : x;
      rec(f, { hRuns: h.runs, hWk: h.wkts, hBalls: h.balls, aRuns: w.runs, aWk: w.wkts, aBalls: w.balls, winner: sm.result!.winner === "user" ? f.home : sm.result!.winner === "opp" ? f.away : "tie" });
    }
    const reward = m.result.winner === "user" ? 30 : m.result.winner === "tie" ? 15 : 10;
    const coins = s.coins + reward;
    set({ fixtures, coins, lastReward: reward, lastMatch: m, match: null, round: Math.min(s.round + 1, 11),
      ledger: [...s.ledger, entry("COINS", reward, coins, `Match reward, round ${s.round}`)] });
  },
}), { name: "boundary-game-v2", storage: createJSONStorage(() => AsyncStorage) }));

export function standings(clubs: Club[], fixtures: Fixture[]) {
  const t = clubs.map((c) => ({ id: c.id, name: c.name, user: !!c.user, p: 0, w: 0, l: 0, t: 0, pts: 0, rf: 0, bf: 0, ra: 0, ba: 0, nrr: 0 }));
  for (const f of fixtures) {
    const r = f.result; if (!r) continue; const h = t.find((x) => x.id === f.home)!, a = t.find((x) => x.id === f.away)!;
    h.p++; a.p++; h.rf += r.hRuns; h.bf += r.hWk >= 10 ? 120 : r.hBalls; h.ra += r.aRuns; h.ba += r.aWk >= 10 ? 120 : r.aBalls;
    a.rf += r.aRuns; a.bf += r.aWk >= 10 ? 120 : r.aBalls; a.ra += r.hRuns; a.ba += r.hWk >= 10 ? 120 : r.hBalls;
    if (r.winner === "tie") { h.t++; a.t++; h.pts++; a.pts++; } else { const w = r.winner === f.home ? h : a, lo = w === h ? a : h; w.w++; w.pts += 2; lo.l++; }
  }
  for (const x of t) x.nrr = (x.bf ? (x.rf / x.bf) * 6 : 0) - (x.ba ? (x.ra / x.ba) * 6 : 0);
  return t.sort((a, b) => b.pts - a.pts || b.nrr - a.nrr);
}
export type { BallEv };
