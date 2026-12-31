import { useSyncExternalStore } from 'react';

// Tiny transient message store. Used for controls that are not built in the prototype yet,
// so a tap always gives feedback instead of silently doing nothing.
let msg: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function toast(text: string, ms = 2200) {
  msg = text;
  emit();
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { msg = null; emit(); }, ms);
}
export const NOT_BUILT = 'Not built in this prototype yet.';
export const useToast = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => msg, () => msg);
