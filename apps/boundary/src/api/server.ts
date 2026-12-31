import { create } from "zustand";
import { api, ApiError, setTokenProvider, type Me, type Roster, type Wallet } from "./client";
import { accessToken } from "../auth";

setTokenProvider(accessToken);

// Server-owned state, read-only on the client. Always replaced by what the API returns.
interface ServerState {
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
  me: Me | null; wallet: Wallet | null; roster: Roster | null;
  load: () => Promise<void>;
  createClub: (name: string, city: string) => Promise<string | null>;
  clear: () => void;
}

const msg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

export const useServer = create<ServerState>((set, get) => ({
  status: "idle", error: null, me: null, wallet: null, roster: null,
  clear: () => set({ status: "idle", error: null, me: null, wallet: null, roster: null }),
  load: async () => {
    set({ status: "loading", error: null });
    try {
      const me = await api.me();
      if (!me.club) { set({ me, wallet: null, roster: null, status: "ready" }); return; }
      const [wallet, roster] = await Promise.all([api.wallet(), api.roster()]);
      set({ me, wallet, roster, status: "ready" });
    } catch (e) { set({ status: "error", error: msg(e) }); }
  },
  createClub: async (name, city) => {
    try { await api.createClub(name.trim(), city.trim()); await get().load(); return null; }
    catch (e) { return msg(e); }
  },
}));
