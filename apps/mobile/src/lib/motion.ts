import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, Vibration } from 'react-native';

// Master switch. Set false to render every motion component as a plain static view (used to isolate touch problems).
export const MOTION_ON = false;

// Respect the OS "reduce motion" setting. All motion components check this.
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => live && setReduced(!!v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setReduced(!!v));
    return () => { live = false; sub?.remove?.(); };
  }, []);
  return reduced || !MOTION_ON;
}

// Light haptics via RN Vibration (Android-first; no extra dependency). No-op on web/iOS silent paths.
export type Buzz = 'tap' | 'good' | 'big' | 'bad';
const PATTERN: Record<Buzz, number | number[]> = { tap: 8, good: [0, 18, 40, 18], big: [0, 30, 50, 30, 50, 60], bad: [0, 60] };
export function haptic(kind: Buzz = 'tap') {
  if (Platform.OS === 'web') return;
  try { Vibration.vibrate(PATTERN[kind] as never); } catch { /* ignore */ }
}
