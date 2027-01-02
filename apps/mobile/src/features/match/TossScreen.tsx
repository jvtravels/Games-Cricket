import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { useLiveView, useMe, useSubmitToss } from '@/api/hooks';
import { ApiError } from '@/api/client';
import { Glyph } from '@/components/ui/icons';
import { AppScreen, Big, Cta, Note, P, Panel } from '@/components/ui/kit';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { color } from '@/theme/tokens';

// Server-authoritative toss. The server says who won, whether you may choose, the pitch and when the window ends.
// The client only counts down to the server's end time (corrected by the server's own clock) and never decides anything.
function useSecondsLeft(endsAt: string | undefined, serverTime: string | undefined): number | null {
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

const PITCH: Record<string, string> = { balanced: 'Balanced: even for bat and ball', pace: 'Pace-friendly: seamers get help', spin: 'Spin-friendly: the ball grips and turns' };

export default function TossScreen({ fixtureId }: { fixtureId: string }) {
  const live = useLiveView(fixtureId);
  const me = useMe();
  const submit = useSubmitToss(fixtureId);
  const key = useRef<Record<string, string>>({});
  const v = live.data;
  const left = useSecondsLeft(v?.window_ends_at, v?.server_time);
  const started = !!v && (v.over_no > 0 || v.status !== 'live');

  useEffect(() => { if (started) go(R.live, true); }, [started]);

  if (live.isLoading) return <AppScreen title="Toss" back={false} live><Note kind="pending" title="Getting the toss from the server" /></AppScreen>;
  if (!v) return <AppScreen title="Toss" back={false} live><Note kind="error" title="Could not load the toss" action="Retry">Check your connection. The match carries on without you.</Note></AppScreen>;

  const mine = me.data?.club?.id === v.toss.winner_club_id;
  const choice = v.toss.choice;
  const err = submit.error instanceof ApiError ? submit.error : null;
  const pick = (c: 'bat' | 'field') => {
    key.current[c] ??= `toss-${c}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    submit.mutate({ choice: c, key: key.current[c] });
  };
  const pitch = PITCH[v.toss.pitch] ?? v.toss.pitch;

  return (
    <AppScreen title="Toss" subtitle={mine ? 'You won the toss' : 'Opponent won the toss'} back={false} live
      footer={v.toss.can_choose && !choice ? (
        <>
          <Cta label="Bat first" sub={left != null ? `${left}s left` : undefined} disabled={submit.isPending} onPress={() => pick('bat')} />
          <Cta label="Field first" tone="secondary" disabled={submit.isPending} onPress={() => pick('field')} />
        </>
      ) : undefined}>
      <Panel style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: color.coins, alignItems: 'center', justifyContent: 'center' }}>
          <Glyph name="ball" size={42} color="#5B3A00" />
        </View>
        {choice ? <Big size={26}>{mine ? `You chose to ${choice === 'bat' ? 'bat' : 'field'}` : `They chose to ${choice === 'bat' ? 'bat' : 'field'}`}</Big>
          : v.toss.can_choose ? <Big size={26}>Bat or field?</Big>
          : <Big size={26}>{mine ? 'Toss window closed' : 'Waiting for their choice'}</Big>}
        <P>{pitch}</P>
        {left != null && !choice ? <Text accessibilityLabel={`${left} seconds left`} style={{ color: color.live, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{left}s</Text> : null}
      </Panel>
      {err ? <Note kind="error" title={err.code === 'MATCH_WINDOW_CLOSED' ? 'Too late' : 'Could not save your choice'}>{err.code === 'MATCH_WINDOW_CLOSED' ? 'The window closed, so the automatic choice stands.' : err.message}</Note> : null}
      <Note kind="info" title="Only the toss winner decides">
        The winner has 15 seconds. If time runs out, the default is chosen for you and the match starts. The server keeps the clock, not your phone.
      </Note>
    </AppScreen>
  );
}
