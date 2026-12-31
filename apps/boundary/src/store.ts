import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Local game state for the web build. Sample data only: balances here are a demo and are never the competitive truth.
type Game = { onboarded: boolean; cr: number; coins: number; finish: () => void; reset: () => void };
export const useGame = create<Game>()(
  persist(
    (set) => ({
      onboarded: false, cr: 400, coins: 250,
      finish: () => set({ onboarded: true }),
      reset: () => set({ onboarded: false, cr: 400, coins: 250 }),
    }),
    { name: "boundary-game", storage: createJSONStorage(() => AsyncStorage) },
  ),
);
