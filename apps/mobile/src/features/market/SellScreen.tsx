import { useState } from 'react';

import { ApiError } from '@/api/client';
import { useCreateListing, useRoster, useTypicalPrice } from '@/api/hooks';
import { apiConfigured } from '@/api/config';
import { View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { HeroButton } from '@/components/ui/HeroButton';
import { Button, Card, Pill, Row, Screen, Stepper, T, TabBar } from '@/components/ui/primitives';
import { feeLakh, formatInr, minIncrementLakh } from '@/lib/money';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { session } from '@/lib/session';
import { screenBackground } from '@/theme/background';
import { ui } from '@/theme/tokens';

// UI-only mock. One decision: the base price. Every listing runs 24 hours and the highest bid wins.
// The typical price is the server's median of recent comparable sales (a guide, never a limit). Until the API is
// configured, or when there are too few sales, the suggestion falls back to this placeholder and the "recently sold" line is hidden.
const FALLBACK_TYPICAL = 250; // lakh

const roundL = (n: number) => Math.max(10, Math.round(n / 10) * 10);

export default function SellScreen({ variant = 'form', playerId }: { variant?: 'form' | 'blocked'; playerId?: string }) {
  const q = useTypicalPrice(playerId);
  const roster = useRoster();
  const create = useCreateListing();
  const [key] = useState(() => `list-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  const real = apiConfigured && !!playerId;
  const pl = real ? roster.data?.players.find((p) => p.id === playerId) : undefined;
  const pname = pl?.name ?? 'Lars Mbeki';
  const err = create.error instanceof ApiError ? create.error : null;
  const serverTypical = q.data?.typical_lakh ?? null;
  const TYPICAL = serverTypical ?? FALLBACK_TYPICAL;
  const showTypical = serverTypical !== null || !apiConfigured;
  const [base, setBase] = useState<number | null>(null);
  const blocked = variant === 'blocked';
  const price = base ?? TYPICAL;
  const step = minIncrementLakh(price);
  const get = price - feeLakh(price);

  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <Screen header={<AppHeader />} title="Sell player" subtitle="Set a base price. Play money only.">
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <T variant="title">{pname}</T>
              <T variant="label" muted>{pl ? `${pl.role} · Age ${pl.age} · Rating ${pl.rating}` : 'Pace bowler · Age 26 · Rating 72'}</T>
            </View>
            <Pill label={blocked ? 'In live match' : 'Can sell'} tone={blocked ? 'live' : 'action'} />
          </Row>
          {showTypical ? <T variant="label" muted>{`Players like him recently sold for about ${formatInr(TYPICAL)}.`}</T> : <T variant="label" muted>Not enough recent sales to show a typical price.</T>}
        </Card>

        {blocked ? (
          <Card>
            <T variant="title">Not available right now</T>
            <T muted>Lars Mbeki is in a live match that started at 19:00. You can sell him after it ends, in about 40 minutes.</T>
            <Button label="Back to squad" kind="secondary" onPress={() => go(R.squad)} />
          </Card>
        ) : (
          <>
            <Card>
              <T variant="label" muted>BASE PRICE</T>
              <Stepper label="base price" value={price} onChange={setBase} step={step} min={10} max={10000} format={formatInr} />
              <Row>{[0.8, 1, 1.2].map((m) => <Pill key={m} label={m === 1 ? 'Typical' : `${m < 1 ? '−' : '+'}${Math.round(Math.abs(1 - m) * 100)}%`} onPress={() => setBase(roundL(TYPICAL * m))} tone={price === roundL(TYPICAL * m) ? 'action' : 'neutral'} />)}</Row>
              {err ? <T variant="label" style={{ color: ui.danger }}>{err.message}</T> : null}
              <T variant="label" muted>Bidding starts here. A low base price attracts more bids.</T>
            </Card>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}><T>Runs for</T><T variant="title">24 hours</T></Row>
              <T variant="label" muted>The highest bid wins. A bid in the last 5 minutes restarts a 5 minute clock. No bids means he stays with you. No cancelling after the first bid.</T>
            </Card>
          </>
        )}
      </Screen>

      {/* Result and action stay in view: what you get is the first thing a seller wants to know. */}
      {blocked ? null : (
        <View style={{ paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10, gap: 8, backgroundColor: 'rgba(9,33,58,0.96)', borderTopWidth: 1, borderTopColor: ui.plateLine }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T muted>{`You get at least ${formatInr(get)}`}</T>
            <T variant="label" muted>{'after 5% fee'}</T>
          </Row>
          <View style={{ flexDirection: 'row' }}>
            <HeroButton inline label="LIST PLAYER" a11yLabel={`List ${pname} with a base price of ${formatInr(price)} for 24 hours`} onPress={() => {
              if (!real) { session.listPlayer({ name: pname, base: price, dur: '24 h' }); go(R.myListings, true); return; }
              if (!create.isPending) create.mutate({ playerId: playerId!, reserveLakh: price, key }, { onSuccess: () => go(R.myListings, true) });
            }} />
          </View>
        </View>
      )}
      <TabBar active="Squad" />
    </View>
  );
}
