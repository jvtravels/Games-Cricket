import { useMemo } from 'react';

import { apiConfigured } from '@/api/config';
import { useLineup, useRoster } from '@/api/hooks';

import { lineupXI } from '@/features/mock/data';
import { kindOf, STARTER_POOL, type DraftPlayer } from '@/lib/starterDraft';
import { useSession } from '@/lib/session';

// The playing XI and bench derived from the squad the manager signed. PROTOTYPE selection only:
// the real XI and lineup validation are server-side. Falls back to the mock XI when no squad is signed.
export type XIPlayer = { n: string; r: number; role: string; x: number; y: number; tag?: string };

export function buildXI(ids: readonly string[], pinned: readonly string[] = [], extra: readonly DraftPlayer[] = []): { xi: XIPlayer[]; bench: string[] } {
  const pool = [...STARTER_POOL, ...extra];
  const picks = [...new Set(ids)].map((id) => pool.find((p) => p.id === id)).filter((p) => !!p);
  if (picks.length < 11) return { xi: lineupXI.map((p) => ({ ...p })) as XIPlayer[], bench: ['Sam Reyes', 'Omar Pike', 'Noor Calder', 'Ben Adeyemi', 'Leo Marsh'] };
  const byRating = [...picks].sort((a, b) => b!.rating - a!.rating);
  const chosen = new Set<string>();
  const add = (p?: (typeof picks)[number]) => { if (p && chosen.size < 11 && !chosen.has(p.id)) chosen.add(p.id); };
  add(byRating.find((p) => kindOf(p!.role) === 'keep'));
  pinned.forEach((n) => add(picks.find((p) => p!.name === n)));
  byRating.filter((p) => kindOf(p!.role) === 'bowl').slice(0, 4).forEach(add);
  byRating.forEach(add);
  const xiPicks = byRating.filter((p) => chosen.has(p!.id));
  const group = (r: string) => (kindOf(r) === 'bowl' ? 1 : 0);
  const ordered = [...xiPicks].sort((a, b) => group(a!.role) - group(b!.role) || b!.rating - a!.rating);
  const xi: XIPlayer[] = ordered.map((p, i) => ({ n: p!.name, r: p!.rating, role: p!.role, x: lineupXI[i].x, y: lineupXI[i].y }));
  const top = [...xi].sort((a, b) => b.r - a.r);
  const keeper = xi.find((p) => kindOf(p.role) === 'keep');
  if (keeper) keeper.tag = 'WK';
  const cap = top.find((p) => p !== keeper) ?? top[0];
  cap.tag = 'C';
  const vc = top.find((p) => p !== cap && p !== keeper);
  if (vc) vc.tag = 'VC';
  const bench = byRating.filter((p) => !chosen.has(p!.id)).map((p) => p!.name).slice(0, 5);
  return { xi, bench };
}

export function useXI() {
  const { squad, flags, signed } = useSession();
  const roster = useRoster();
  const lineup = useLineup();
  // Bench taps pin a player into the XI (prototype). Newest pin wins.
  const pins = Object.keys(flags).filter((k) => k.startsWith('pin:') && flags[k]).map((k) => k.slice(4)).reverse().join('|');
  return useMemo(() => {
    // Live: the server's saved XI (display only; the server validates every lineup change).
    if (apiConfigured && roster.data && lineup.data && lineup.data.xi.length === 11) {
      const byId = new Map(roster.data.players.map((p) => [p.id, p]));
      const group = (r: string) => (kindOf(r) === 'bowl' ? 1 : 0);
      const picks = lineup.data.xi.map((id) => byId.get(id)).filter((p) => !!p);
      const ordered = [...picks].sort((a, b) => group(a.role) - group(b.role) || b.rating - a.rating);
      const xi: XIPlayer[] = ordered.map((p, i) => ({ n: p.name, r: p.rating, role: p.role, x: lineupXI[i].x, y: lineupXI[i].y }));
      const keeper = xi.find((p) => kindOf(p.role) === 'keep');
      if (keeper) keeper.tag = 'WK';
      return { xi, bench: lineup.data.bench.map((id) => byId.get(id)?.name ?? '').filter(Boolean) };
    }
    if (apiConfigured && (roster.isLoading || lineup.isLoading)) return { xi: [] as XIPlayer[], bench: [] as string[] };
    const extra: DraftPlayer[] = signed.map((g) => ({ id: g.id, name: g.name, role: g.role, rating: g.rating, price: g.paid }));
    return buildXI([...squad, ...extra.map((g) => g.id)], pins ? pins.split('|') : [], extra);
  }, [squad, signed, pins, roster.data, lineup.data, roster.isLoading, lineup.isLoading]);
}
