import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ApiError } from '@/api/client';
import { useLiveView, useMe, useSubmitCommand } from '@/api/hooks';
import { AppScreen, Cta, H, Note, P, Panel } from '@/components/ui/kit';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { color, font, ui } from '@/theme/tokens';

// Server-authoritative live match: the server owns the score, the over window and every ball. This screen shows the
// public state, lets you set your call for the NEXT over, and never simulates anything.
const BAT = ['safe', 'balanced', 'attack', 'adaptive'];
const BOWL = ['adaptive', 'balanced', 'attack', 'defend'];
const HINT: Record<string, string> = { safe: 'Protect wickets', balanced: 'Steady build', attack: 'Go big, lose more', adaptive: 'Let the plan read the moment', defend: 'Squeeze the runs' };
const num = { fontVariant: ['tabular-nums' as const] };
const overs = (b: number) => `${Math.floor(b / 6)}.${b % 6}`;
const ball = (o: unknown) => (o === -1 ? 'W' : String(o));

function useSecondsLeft(endsAt?: string, serverTime?: string): number | null {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!endsAt) return;
    const skew = serverTime ? Date.parse(serverTime) - Date.now() : 0;
    const calc = () => setLeft(Math.max(0, Math.ceil((Date.parse(endsAt) - (Date.now() + skew)) / 1000)));
    calc();
    const t = setInterval(calc, 250);
    return () => clearInterval(t);
  }, [endsAt, serverTime]);
  return endsAt ? left : null;
}

function Option({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${label}${sub ? `. ${sub}` : ''}`}
      style={{ flexBasis: '48%', flexGrow: 1, minHeight: 52, paddingHorizontal: 12, borderRadius: 12, justifyContent: 'center', backgroundColor: on ? 'rgba(76,194,255,0.14)' : ui.plateMid, borderWidth: 2, borderColor: on ? ui.cyan : ui.plateLine }}>
      <Text style={{ color: ui.title, fontSize: 15, fontFamily: font.bold }}>{label}{on ? '  ✓' : ''}</Text>
      {sub ? <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '600' }}>{sub}</Text> : null}
    </Pressable>
  );
}

export default function LiveServerScreen({ fixtureId }: { fixtureId: string }) {
  const live = useLiveView(fixtureId);
  const me = useMe();
  const submit = useSubmitCommand(fixtureId);
  const v = live.data;
  const left = useSecondsLeft(v?.window_ends_at, v?.server_time);
  const [intent, setIntent] = useState<string | null>(null);
  const [bowler, setBowler] = useState<string | null>(null);
  const [batter, setBatter] = useState<string | null>(null);
  const [inc, setInc] = useState<string | null>(null);
  const [out, setOut] = useState<string | null>(null);
  const keys = useRef<Record<string, string>>({});
  const done = !!v && v.status !== 'live';


  if (live.isLoading) return <AppScreen title="Live" back={false} live><Note kind="pending" title="Joining the match" /></AppScreen>;
  if (!v) return <AppScreen title="Live" back={false} live><Note kind="error" title="Could not load the match">Check your connection. The match carries on and your saved plan applies.</Note></AppScreen>;

  if (done) {
    const mine = me.data?.club?.id;
    const won = v.winner_club_id ? v.winner_club_id === mine : null;
    const head = won == null ? 'Match tied' : won ? 'You won' : 'You lost';
    return (
      <AppScreen title={head} subtitle={v.reason ?? undefined} back={false}
        footer={<Cta label="Back to home" onPress={() => go(R.home, true)} />}>
        <Panel style={{ alignItems: 'center', paddingVertical: 18, gap: 4 }}>
          <Text accessibilityLabel={`${v.score.runs} for ${v.score.wickets}`} style={[{ color: color.text, fontSize: 56, lineHeight: 60, fontFamily: font.display }, num]}>{v.score.runs}/{v.score.wickets}</Text>
          <P>{overs(v.score.balls)} overs · final innings</P>
        </Panel>
        {v.super_overs > 0 ? <Note kind="info" title="Decided by a Super Over">{v.super_overs === 1 ? 'The scores were level, so one extra over each decided it.' : `The scores stayed level through ${v.super_overs} Super Overs.`}</Note> : null}
      </AppScreen>
    );
  }

  const bowling = v.my_side === 'bowl';
  const intents = bowling ? BOWL : BAT;
  const saved = (v.my_command as { intent?: string; bowler?: string } | null) ?? null;
  const pickIntent = intent ?? saved?.intent ?? null;
  const pickBowler = bowler ?? saved?.bowler ?? null;
  const next = v.over_no + 1;
  const need = v.score.target != null ? v.score.target - v.score.runs : null;
  const err = submit.error instanceof ApiError ? submit.error : null;
  const impactPick = inc && out ? { incoming: inc, outgoing: out } : null;
  const dirty = !!impactPick || (batter != null && batter !== (saved as { next_batter?: string } | null)?.next_batter) || (intent != null && intent !== saved?.intent) || (bowler != null && bowler !== saved?.bowler);

  const lock = () => {
    const cmd = { over_no: v.over_no, ...(pickIntent ? { intent: pickIntent } : {}), ...(pickBowler ? { bowler: pickBowler } : {}), ...(batter ? { next_batter: batter } : {}), ...(impactPick ? { impact: impactPick } : {}) };
    const sig = JSON.stringify(cmd);
    keys.current[sig] ??= `cmd-${v.over_no}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    submit.mutate({ cmd, key: keys.current[sig] }, { onSuccess: () => { setIntent(null); setBowler(null); setBatter(null); setInc(null); setOut(null); } });
  };

  return (
    <AppScreen title={`Over ${next}`} subtitle={`Innings ${v.innings} · ${bowling ? 'You are bowling' : 'You are batting'}`} back={false} live
      footer={<Cta label={dirty || !saved ? 'Lock in' : 'Saved for this over'} sub={left != null ? `${left}s left` : undefined} disabled={submit.isPending || (!dirty && !!saved) || (!pickIntent && !pickBowler && !batter && !impactPick)} onPress={lock} />}>
      <Panel style={{ alignItems: 'center', paddingVertical: 18, gap: 4 }}>
        <Text accessibilityLabel={`${v.score.runs} for ${v.score.wickets} after ${overs(v.score.balls)} overs`} style={[{ color: color.text, fontSize: 56, lineHeight: 60, fontFamily: font.display }, num]}>{v.score.runs}/{v.score.wickets}</Text>
        <P>{overs(v.score.balls)} overs{need != null ? ` · need ${Math.max(0, need)} to win` : ''}</P>
      </Panel>

      {v.last_over ? (
        <Panel>
          <H>Last over</H>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }} accessibilityLabel={`Last over: ${v.last_over.outcomes.map(ball).join(', ')}`}>
            {v.last_over.outcomes.map((o, i) => (
              <View key={i} style={{ minWidth: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: o === -1 ? ui.danger : o === 4 || o === 6 ? color.action : ui.plateMid }}>
                <Text style={[{ color: o === -1 || o === 4 || o === 6 ? '#06281C' : color.text, fontWeight: '800' }, num]}>{ball(o)}</Text>
              </View>
            ))}
          </View>
        </Panel>
      ) : null}

      <H right={saved ? 'Saved' : undefined}>Your call for this over</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {intents.map((i) => <Option key={i} label={i[0].toUpperCase() + i.slice(1)} sub={HINT[i]} on={pickIntent === i} onPress={() => setIntent(i)} />)}
      </View>

      {bowling && v.bowlers.length ? (
        <>
          <H>Bowler</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {v.bowlers.map((b) => <Option key={b.id} label={b.name} sub={b.overs_left != null ? `${b.overs_left} overs left` : undefined} on={pickBowler === b.id} onPress={() => setBowler(b.id)} />)}
          </View>
        </>
      ) : null}

      {err ? <Note kind="error" title={err.code === 'MATCH_WINDOW_CLOSED' ? 'Too late for this over' : 'Could not save your call'}>{err.code === 'MATCH_WINDOW_CLOSED' ? 'The window closed, so your saved plan applied.' : err.message}</Note> : null}
      <Note kind="info" title="Edit until the timer ends">If you do nothing, your saved plan applies. The server keeps the clock. You cannot see the other club&apos;s call.</Note>
      {!bowling && v.batters.length ? (
        <>
          <H>Next batter</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {v.batters.map((b) => <Option key={b.id} label={b.name} on={batter === b.id} onPress={() => setBatter(b.id)} />)}
          </View>
        </>
      ) : null}
      {v.impact ? (
        <>
          <H>Impact player (once per match)</H>
          <P>Bring on:</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {v.impact.bench.map((b) => <Option key={b.id} label={b.name} on={inc === b.id} onPress={() => setInc(inc === b.id ? null : b.id)} />)}
          </View>
          <P>Take off:</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {v.impact.xi.map((b) => <Option key={b.id} label={b.name} on={out === b.id} onPress={() => setOut(out === b.id ? null : b.id)} />)}
          </View>
          {inc && !out ? <Note kind="info" title="Pick who comes off">Choose one player to replace.</Note> : null}
        </>
      ) : null}
    </AppScreen>
  );
}
