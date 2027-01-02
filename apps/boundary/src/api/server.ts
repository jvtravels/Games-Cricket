import { forgetLocalData } from "./local";
import { create } from "zustand";
import { api, ApiError, onWaking, setTokenProvider, type Me, type Roster, type Wallet, type Lineup, type Tactics, type Inbox, type CalendarItem } from "./client";
import { accessToken, signOut } from "../auth";
import { forgetAgeConfirmation, settleAge } from "./age";
import { useGame } from "../store";
import { activeCurrency, setSavedRegion } from "../money";

setTokenProvider(accessToken);

// Server-owned state, read-only on the client. Always replaced by what the API returns.
interface ServerState {
  status: "idle" | "loading" | "ready" | "error";
  waking: boolean;
  error: string | null;
  me: Me | null; wallet: Wallet | null; roster: Roster | null;
  // Club-management slices, loaded on demand by the squad screens.
  lineup: Lineup | null; tactics: Tactics | null; inbox: Inbox | null; calendar: CalendarItem[] | null;
  refreshSquad: () => Promise<string | null>;
  refreshHome: () => Promise<string | null>;
  load: () => Promise<void>;
  createClub: (name: string, city: string, country: string | null, managerName?: string) => Promise<string | null>;
  setRegion: (country: string, currency: string) => Promise<string | null>;
  clear: () => void;
}

const msg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

export const useServer = create<ServerState>((set, get) => ({
  status: "idle", waking: false, error: null, me: null, wallet: null, roster: null,
  lineup: null, tactics: null, inbox: null, calendar: null,
  refreshSquad: async () => {
    try { const [roster, lineup, tactics] = await Promise.all([api.roster(), api.lineup(), api.tactics()]); set({ roster, lineup, tactics }); return null; }
    catch (e) { return msg(e); }
  },
  refreshHome: async () => {
    try { const [wallet, calendar, inbox] = await Promise.all([api.wallet(), api.calendar(), api.inbox()]); set({ wallet, calendar, inbox }); return null; }
    catch (e) { return msg(e); }
  },
  clear: () => { forgetLocalData(); set({ status: "idle", error: null, me: null, wallet: null, roster: null, lineup: null, tactics: null, inbox: null, calendar: null }); },
  load: async () => {
    set({ status: "loading", error: null });
    try {
      // A sign-up tick waiting on this device (e.g. after the Google redirect) is sent here, once.
      const me = await settleAge(await api.me());
      if (!me.club) { set({ me, wallet: null, roster: null, status: "ready" }); return; }
      const [wallet, roster] = await Promise.all([api.wallet(), api.roster()]);
      set({ me, wallet, roster, status: "ready" });
    } catch (e) { set({ status: "error", error: msg(e) }); }
  },
  createClub: async (name, city, country, managerName) => {
    try { await api.createClub(name.trim(), city.trim(), country, managerName?.trim() || null); await get().load(); return null; }
    catch (e) { return msg(e); }
  },
  setRegion: async (country, currency) => {
    try {
      const r = await api.setRegion(country, currency);
      const me = get().me;
      if (me) set({ me: { ...me, country: r.country, currency: r.currency } });
      return null;
    } catch (e) { return msg(e); }
  },
}));

onWaking((waking) => useServer.setState({ waking }));
// Money formatting follows the player's saved country and currency (region-v1).
useServer.subscribe((s, prev) => { if (s.me !== prev.me) setSavedRegion(s.me); });

/** The player's display currency; components using it redraw when the player changes it. */
export const useCurrency = (): string => useServer((s) => activeCurrency(s.me));

/** Sign out and forget this account on the device: server state, the offline copy, pending write intents and
 *  the signed-in flags. The next boot then starts at sign-in instead of calling the API without a session. */
export async function signOutAndForget() {
  try { await signOut(); }
  finally { forgetSignedOutDevice(); }
}

/** Forget the account on this device without calling the sign-in service (its session is already gone). */
export function forgetSignedOutDevice() {
  forgetAgeConfirmation(); useServer.getState().clear(); useGame.setState({ user: null, onboarded: false });
}
