import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';

import { listings } from '@/features/mock/data';
import { minIncrementLakh } from '@/lib/money';

// PROTOTYPE session state so the flow behaves like a game: actions change what other screens show.
// In-memory only and mock-driven. Real balances, bids and results come from the server (API-only writes);
// replace this with TanStack Query reads once the backend exists. Never treat this as competitive truth.
export type Bid = { id: string; name: string; role: string; max: number };
// Every listing runs 24 hours. `base` is the starting price the seller sets; the highest bid wins.
export type Listing = { name: string; base: number; dur: string };
export type Summary = { my: string; opp: string; margin: string; won: boolean; star: string; notes: string[] };
export type Signed = { id: string; name: string; role: string; age: number; rating: number; pot?: number; bat?: number; bwl?: number; fld?: number; paid: number };
export type Phase = 'prep' | 'inMatch' | 'played';
type State = {
  onboarded: boolean;
  clubName: string;
  squad: string[]; // starter-pool ids signed during onboarding
  city: string;
  league: boolean;
  purse: number; // integer lakh
  reserved: number;
  coins: number;
  bids: Bid[];
  signed: Signed[]; // players won at auction (prototype settlement)
  results: string[]; // plain-language auction outcomes for the Activity feed, newest first
  listings: Listing[];
  lineupSaved: boolean;
  phase: Phase;
  round: number;
  won: number;
  lost: number;
  lastWon: boolean | null;
  summary: Summary | null;
  ready: boolean; // true once saved data has been read from this phone (not persisted)
  flags: Record<string, string | boolean>; // prototype UI flags: owned/equipped cosmetics, reports, blocks, read state
};

export type SessionState = State;
const initial: State = { onboarded: false, squad: [], clubName: 'Harbour Kings', city: 'Port Meridian', league: false, purse: 4000, reserved: 0, coins: 250, bids: [], signed: [], results: [], listings: [], lineupSaved: false, phase: 'prep', round: 1, won: 0, lost: 0, lastWon: null, summary: null, ready: false, flags: {} };
let state: State = initial;
const subs = new Set<() => void>();
// PROTOTYPE persistence: a local copy so the club survives an app restart. This is NOT competitive truth;
// the server owns balances, squads and results. Contains no tokens or secrets.
const KEY = 'boundary.session.v1';
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const persist = () => {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { ready, ...rest } = state;
    void ready;
    AsyncStorage.setItem(KEY, JSON.stringify(rest)).catch(() => {});
  }, 250);
};
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
  if (state.ready) persist();
};
// Reads saved data once at startup. A match that was running when the app closed restarts at prep.
export async function hydrateSession() {
  if (state.ready) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<State>) : {};
    state = { ...initial, ...saved, phase: saved.phase === 'inMatch' ? 'prep' : saved.phase ?? 'prep', ready: true };
  } catch {
    state = { ...state, ready: true };
  }
  subs.forEach((f) => f());
}
void hydrateSession();

// Round 1 is a labelled Welcome match against a House club (weaker opponent strength, same engine rules).
export const WELCOME_BONUS_COINS = 60;
export const isWelcomeMatch = (round: number) => round === 1;
export const OPPONENTS = ['Rookie XI (House)', 'Dockside Lions', 'Summit Royals', 'Coral Bay XI'];
export const opponentOf = (round: number) => OPPONENTS[(round - 1) % OPPONENTS.length];

export const session = {
  setClub: (clubName: string, city: string) => set({ clubName, city }),
  // Prototype: server must re-validate the draft and write purse/ledger atomically.
  signSquad: (ids: string[], spent: number) => set({ squad: [...new Set(ids)], purse: initial.purse - spent }), // idempotent: always from the starting purse
  joinLeague: () => set({ league: true }),
  completeOnboarding: () => set({ onboarded: true }),
  placeBid: (b: Bid) => {
    const old = state.bids.find((x) => x.id === b.id);
    // A repeat bid replaces your private maximum; only the difference is newly reserved.
    set({ bids: old ? state.bids.map((x) => (x.id === b.id ? b : x)) : [...state.bids, b], reserved: state.reserved - (old?.max ?? 0) + b.max });
  },
  listPlayer: (l: Listing) => set({ listings: [...state.listings.filter((x) => x.name !== l.name), l] }),
  saveLineup: () => set({ lineupSaved: true }),
  startMatch: () => set({ phase: 'inMatch' }),
  finishMatch: (won: boolean, summary?: Summary) => set({ phase: 'played', lastWon: won, summary: summary ?? null, won: state.won + (won ? 1 : 0), lost: state.lost + (won ? 0 : 1), coins: state.coins + 40 + (state.round === 1 ? WELCOME_BONUS_COINS : 0) }),
  // PROTOTYPE settlement: when a fixture day passes, open lots close. A bid at or above the lot's minimum next bid wins and
  // is paid in full (sample rule: no rival raises). Otherwise the reservation is released. The server owns real auctions.
  nextFixture: () => {
    const won: Signed[] = [];
    const notes: string[] = [];
    let purse = state.purse;
    for (const b of state.bids) {
      const l = listings.find((x) => x.id === b.id);
      const need = l ? l.price + minIncrementLakh(l.price) : Infinity;
      if (l && b.max >= need && b.max <= purse) { purse -= b.max; won.push({ id: l.id, name: l.name, role: l.role, age: l.age, rating: l.rating, pot: l.pot, bat: l.bat, bwl: l.bwl, fld: l.fld, paid: b.max }); notes.push(`Won ${b.name}`); }
      else notes.push(`Lost ${b.name}: bid released`);
    }
    set({ phase: 'prep', summary: null, lineupSaved: false, round: state.round + 1, bids: [], reserved: 0, purse, signed: [...state.signed, ...won.filter((w) => !state.signed.some((x) => x.id === w.id))], results: [...notes, ...state.results].slice(0, 20) });
  },
  setFlag: (k: string, v: string | boolean = true) => set({ flags: { ...state.flags, [k]: v } }),
  // Prototype only: the server writes balanced ledger entries for every coin change.
  spendCoins: (n: number) => { if (n < 0 || n > state.coins) return false; set({ coins: state.coins - n }); return true; },
  reset: () => { set({ ...initial, ready: true }); AsyncStorage.removeItem(KEY).catch(() => {}); },
};

// Canvas/test only: renders a screen as if the session held these values, without touching the real store.
// Lets one canvas show many states side by side. Never set in the app itself.
export const SessionOverride = createContext<Partial<State> | null>(null);

export function useSession(): State {
  const real = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
  const o = useContext(SessionOverride);
  return useMemo(() => (o ? { ...real, ...o } : real), [real, o]);
}

// Club name rule from the setup screen: 3 to 24 letters, spaces, apostrophes or hyphens.
export function clubNameError(name: string): string | undefined {
  const n = name.trim();
  if (n.length < 3) return 'Use at least 3 letters.';
  if (n.length > 24) return 'Use 24 letters or fewer.';
  if (!/^[A-Za-z][A-Za-z '\-]*$/.test(n)) return 'Letters, spaces, apostrophes and hyphens only.';
  return undefined;
}

export const useFlag = (k: string): string | boolean | undefined => useSession().flags[k];
