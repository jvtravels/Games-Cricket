// Deterministic, serialisable randomness: value n of a seed. No hidden mutable state.
export function rand(seed: number, n: number): number {
  let t = (seed + Math.imul(n + 1, 0x9e3779b9)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = <T,>(a: T[], seed: number, n: number): T => a[Math.floor(rand(seed, n) * a.length)];
