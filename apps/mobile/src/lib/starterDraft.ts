// First-squad draft rules. PROTOTYPE: the pool, prices and rules are mock; the server must own and enforce all of them
// (same pool for every new manager, fixed prices, no rerolls). Players here are fictional.
export type DraftPlayer = { id: string; name: string; role: string; rating: number; price: number }; // price: integer lakh
export type Kind = 'bat' | 'keep' | 'bowl' | 'all';

export const DRAFT = { purse: 4000, min: 14, max: 18, maxElite: 2, elite: 80, minBat: 4, minBowl: 4, minKeep: 1, minAll: 1 } as const;

const P = (id: string, name: string, role: string, rating: number, price: number): DraftPlayer => ({ id, name, role, rating, price });
export const STARTER_POOL: readonly DraftPlayer[] = [
  P('s01', 'Rohan Ashgrove', 'Opening bat', 84, 1250), P('s02', 'Dario Valcourt', 'Pace bowler', 83, 1200), P('s03', 'Kenji Maraude', 'All-rounder', 81, 1100),
  P('s04', 'Idris Calloway', 'Batter', 78, 820), P('s05', 'Mateo Brandt', 'Spinner', 77, 780), P('s06', 'Felix Oyelaran', 'Pace bowler', 76, 700),
  P('s07', 'Haruto Weiss', 'Keeper-bat', 75, 650), P('s08', 'Anton Rasmussen', 'All-rounder', 74, 600), P('s09', 'Vikram Tallis', 'Batter', 73, 520),
  P('s10', 'Jonas Merrick', 'Spinner', 72, 470), P('s11', 'Cyrus Dahlgren', 'Pace bowler', 71, 430), P('s12', 'Leo Banerjee', 'Batter', 70, 380),
  P('s13', 'Omari Fenwick', 'Batter', 69, 300), P('s14', 'Tobias Quill', 'Pace bowler', 68, 270), P('s15', 'Sanjay Pellegrin', 'Spinner', 67, 240),
  P('s16', 'Ezra Holloway', 'All-rounder', 67, 250), P('s17', 'Pavel Nakamura', 'Keeper-bat', 66, 220), P('s18', 'Mika Sandoval', 'Batter', 66, 210),
  P('s19', 'Rafael Dunmore', 'Pace bowler', 65, 190), P('s20', 'Aziz Lindqvist', 'Spinner', 65, 180), P('s21', 'Colm Reddick', 'Batter', 63, 120),
  P('s22', 'Theo Abara', 'Pace bowler', 62, 110), P('s23', 'Hugo Penrose', 'Spinner', 61, 95), P('s24', 'Nils Okonjo', 'All-rounder', 61, 100),
  P('s25', 'Dmitri Vance', 'Keeper', 60, 80), P('s26', 'Cal Mbatha', 'Pace bowler', 59, 70), P('s27', 'Joel Santini', 'Batter', 58, 60),
  P('s28', 'Reza Holt', 'Spinner', 57, 55), P('s29', 'Ivo Thackeray', 'Pace bowler', 56, 45), P('s30', 'Wes Adeyemi', 'Batter', 55, 40),
];

export const kindOf = (role: string): Kind => (/all/i.test(role) ? 'all' : /keep/i.test(role) ? 'keep' : /bowl|spin|pace/i.test(role) ? 'bowl' : 'bat');
// Keeper-bats also count as batters for the batting minimum.
export type Check = { key: string; label: string; ok: boolean };

export function evaluate(ids: readonly string[]) {
  const picks = [...new Set(ids)].map((id) => STARTER_POOL.find((p) => p.id === id)).filter((p): p is DraftPlayer => !!p);
  const spent = picks.reduce((s, p) => s + p.price, 0);
  const left = DRAFT.purse - spent;
  const n = (k: Kind) => picks.filter((p) => kindOf(p.role) === k).length;
  const bat = n('bat') + n('keep');
  const elite = picks.filter((p) => p.rating >= DRAFT.elite).length;
  const checks: Check[] = [
    { key: 'size', label: `${DRAFT.min} to ${DRAFT.max} players (${picks.length})`, ok: picks.length >= DRAFT.min && picks.length <= DRAFT.max },
    { key: 'bat', label: `At least ${DRAFT.minBat} batters (${bat})`, ok: bat >= DRAFT.minBat },
    { key: 'bowl', label: `At least ${DRAFT.minBowl} bowlers (${n('bowl')})`, ok: n('bowl') >= DRAFT.minBowl },
    { key: 'keep', label: `A wicketkeeper (${n('keep')})`, ok: n('keep') >= DRAFT.minKeep },
    { key: 'all', label: `An all-rounder (${n('all')})`, ok: n('all') >= DRAFT.minAll },
    { key: 'elite', label: `At most ${DRAFT.maxElite} Elite players (${elite})`, ok: elite <= DRAFT.maxElite },
    { key: 'purse', label: 'Within your purse', ok: left >= 0 },
  ];
  return { picks, spent, left, elite, checks, valid: checks.every((c) => c.ok), firstProblem: checks.find((c) => !c.ok)?.label };
}

// Why a player cannot be added right now (undefined = can add). Mirrors what the server will reject.
export function blockReason(ids: readonly string[], p: DraftPlayer): string | undefined {
  if (ids.length >= DRAFT.max) return `Squad is full (${DRAFT.max})`;
  const e = evaluate(ids);
  if (p.rating >= DRAFT.elite && e.elite >= DRAFT.maxElite) return `Only ${DRAFT.maxElite} Elite players allowed`;
  if (p.price > e.left) return 'Not enough purse';
  return undefined;
}

// A fixed, deterministic balanced suggestion (not random, so it is not a reroll).
export const SUGGESTED = ['s13', 's06', 's07', 's12', 's14', 's16', 's18', 's20', 's21', 's22', 's24', 's26', 's27', 's30'] as const;
