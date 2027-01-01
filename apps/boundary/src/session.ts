import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

/* Who is signed in on this device and whether they finished setup, plus the app-wide toast.
   This used to live in the prototype game store ("boundary-game-v2"); it is separate so the online build
   never loads the prototype store or its match engine. Server data is never kept here. */

export type SessionUser = { email: string; provider: "email" | "google" };
interface Session {
  user: SessionUser | null;
  onboarded: boolean;
  toast: string | null;
  setUser: (u: SessionUser | null) => void;
  finish: () => void;
  say: (t: string | null) => void;
  clear: () => void;
}

export const SESSION_KEY = "boundary-session-v1";
export const LEGACY_KEY = "boundary-game-v2";

/** Reads the session, falling back once to the fields kept by the old combined store so nobody is signed out
 *  by this change. Only `user` and `onboarded` are carried over. */
export function sessionStorage(base: StateStorage): StateStorage {
  return {
    getItem: async (name) => {
      const v = await base.getItem(name);
      if (v !== null || name !== SESSION_KEY) return v;
      const old = await base.getItem(LEGACY_KEY);
      if (!old) return null;
      try {
        const s = (JSON.parse(old) as { state?: { user?: SessionUser | null; onboarded?: boolean } }).state ?? {};
        return JSON.stringify({ state: { user: s.user ?? null, onboarded: !!s.onboarded }, version: 0 });
      } catch { return null; }
    },
    setItem: (name, value) => base.setItem(name, value),
    removeItem: (name) => base.removeItem(name),
  };
}

export const useSession = create<Session>()(persist((set) => ({
  user: null, onboarded: false, toast: null,
  setUser: (user) => set({ user }),
  finish: () => set({ onboarded: true }),
  say: (toast) => set({ toast }),
  clear: () => set({ user: null, onboarded: false, toast: null }),
}), {
  name: SESSION_KEY,
  storage: createJSONStorage(() => sessionStorage(AsyncStorage)),
  partialize: (s) => ({ user: s.user, onboarded: s.onboarded }),
}));
