import { useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { ApiError } from '@/api/client';
import { useLineup, useRoster, useSaveLineup } from '@/api/hooks';
import { RoleIcon } from '@/components/ui/icons';
import { AppScreen, Cta, H, Note, P, Panel, Row2, Sep } from '@/components/ui/kit';
import { haptic } from '@/lib/motion';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { toast } from '@/lib/toast';
import { color } from '@/theme/tokens';

// Live lineup editor. The server owns validity: we only propose a swap and show its answer.
export default function LiveLineup() {
  const roster = useRoster();
  const lineup = useLineup();
  const save = useSaveLineup();
  const [edit, setDraft] = useState<{ xi: string[]; bench: string[] } | null>(null);
  const draft = edit ?? (lineup.data ? { xi: lineup.data.xi, bench: lineup.data.bench } : null);
  const key = useRef<string | null>(null);

  const byId = new Map((roster.data?.players ?? []).map((p) => [p.id, p]));
  const dirty = !!draft && !!lineup.data && (draft.xi.join() !== lineup.data.xi.join() || draft.bench.join() !== lineup.data.bench.join());
  const err = save.error instanceof ApiError ? save.error : null;

  const bring = (id: string) => {
    if (!draft) return;
    const out = [...draft.xi].filter((x) => !/keep/i.test(byId.get(x)?.role ?? '')).sort((a, b) => (byId.get(a)?.rating ?? 0) - (byId.get(b)?.rating ?? 0))[0];
    if (!out) return;
    key.current = null; save.reset();
    setDraft({ xi: draft.xi.map((x) => (x === out ? id : x)), bench: draft.bench.map((b) => (b === id ? out : b)) });
    haptic('good');
    toast(`${byId.get(id)?.name} is in the XI. The lowest-rated player makes way.`);
  };

  const onSave = () => {
    if (!draft || !roster.data) return;
    key.current ??= `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    save.mutate({ expectedRosterVersion: roster.data.roster_version, xi: draft.xi, bench: draft.bench, key: key.current }, {
      onSuccess: () => { toast('Lineup saved.'); go(R.home, true); },
      onError: (e) => { if (!(e instanceof ApiError) || !e.retryable) key.current = null; if (e instanceof ApiError && e.code === 'STALE_VERSION') setDraft(null); },
    });
  };

  if (roster.isLoading || lineup.isLoading || !draft) {
    return <AppScreen title="Lineup" subtitle="Loading your squad…">{roster.isError || lineup.isError ? <Note kind="locked" title="Could not load your squad">Check your connection and try again.</Note> : <P>Loading…</P>}</AppScreen>;
  }
  return (
    <AppScreen title="Lineup" subtitle="XI + 5 bench" footer={<><Cta onPress={onSave} disabled={!dirty || save.isPending} label={save.isPending ? 'Saving…' : 'Save lineup'} /><P style={{ textAlign: 'center' }}>The server checks your lineup. It locks at 18:45, before the 19:00 toss (server time).</P></>}>
      {err ? <Note kind="locked" title={err.code === 'STALE_VERSION' ? 'Your squad changed' : 'Lineup not saved'}>{err.code === 'STALE_VERSION' ? 'We reloaded it. Check your XI and save again.' : err.message}</Note> : null}
      <H right={`${draft.xi.length}/11`}>Playing XI</H>
      <Panel>
        {draft.xi.map((id, i) => { const p = byId.get(id); if (!p) return null; return (
          <View key={id}>{i ? <Sep /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
              <Text style={{ width: 22, color: color.textFaint, fontWeight: '800' }}>{i + 1}</Text>
              <RoleIcon role={p.role} size={20} />
              <Text style={{ flex: 1, color: color.text, fontWeight: '800', fontSize: 14 }}>{p.name}</Text>
              <Text style={{ color: color.text, fontWeight: '900', width: 28, textAlign: 'right' }}>{p.rating}</Text>
            </View>
          </View>); })}
      </Panel>
      <H right={`${draft.bench.length}/5`}>Bench</H>
      <Panel>{draft.bench.map((id, i) => { const p = byId.get(id); if (!p) return null; return <View key={id}>{i ? <Sep /> : null}<Row2 title={p.name} sub={`${p.role} · ${p.rating} · tap to bring into the XI`} chevron onPress={() => bring(id)} /></View>; })}</Panel>
    </AppScreen>
  );
}
