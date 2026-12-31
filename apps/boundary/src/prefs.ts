import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Device-local preferences and drafts. Nothing here is competitive state.
export interface Report { t: number; cat: string; text: string }
interface P {
  sound: boolean; reduceMotion: boolean; largeText: boolean; notify: boolean; reports: Report[];
  set: (k: "sound" | "reduceMotion" | "largeText" | "notify", v: boolean) => void; addReport: (r: Report) => void;
}
export const usePrefs = create<P>()(persist((set) => ({
  sound: true, reduceMotion: false, largeText: false, notify: false, reports: [],
  set: (k, v) => set({ [k]: v } as Pick<P, typeof k>),
  addReport: (r) => set((s) => ({ reports: [r, ...s.reports].slice(0, 20) })),
}), { name: "boundary-prefs-v1", storage: createJSONStorage(() => AsyncStorage) }));

// Which player the profile and training screens show. Transient.
export const useFocus = create<{ id: string | null; set: (id: string | null) => void }>((set) => ({ id: null, set: (id) => set({ id }) }));
