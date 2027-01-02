import { useState } from 'react';
import { View } from 'react-native';

import { Diamonds, PlayerEmblem, Radar, tierOf } from '@/components/ui/art';
import { AppScreen, Big, Cta, H, Hero, Note, P, Panel, Row2, Sep, Seg, Stat, Tag } from '@/components/ui/kit';
import { listings } from '@/features/mock/data';
import { STARTER_POOL } from '@/lib/starterDraft';
import { formatInr, minIncrementLakh } from '@/lib/money';
import { back } from '@/lib/nav';
import { session, useSession } from '@/lib/session';
import { toast } from '@/lib/toast';
import { haptic } from '@/lib/motion';
import { R } from '@/lib/routes';
import { color } from '@/theme/tokens';

const skills = [['Power', 78], ['Timing', 74], ['Running', 61], ['Temperament', 66], ['Fielding', 58]] as const;

// 09 /market/[auctionId]
export function AuctionDetail({ id = 'a1' }: { id?: string }) {
  const lot = listings.find((l) => l.id === id) ?? listings[0];
  const { bids } = useSession();
  const mine = bids.some((b) => b.id === lot.id);
  const step = minIncrementLakh(lot.price);
  const t = tierOf(lot.rating);
  return (
    <AppScreen title={lot.name} subtitle={`${lot.role} · age ${lot.age}`} right={<Tag label="Live" tone={color.live} solid />} footer={<><Cta to={`/market/${lot.id}/bid`} label={mine ? 'Raise your maximum' : 'Place a bid'} /><P style={{ textAlign: 'center' }}>Your maximum stays private.</P></>}>
      <Hero h={170}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <PlayerEmblem name={lot.name} size={96} accent={t.c} />
          <View style={{ gap: 4 }}>
            <Big size={44}>{lot.rating}</Big>
            <Diamonds n={t.n} color={t.c} />
            <Tag label={t.name} tone={t.c} />
          </View>
        </View>
      </Hero>
      <View style={{ flexDirection: 'row', gap: 8 }}>
         <Stat label="Top bid" value={formatInr(lot.price)} tone={color.credits} />
        <Stat label="Ends in" value={lot.ends} tone={color.live} sub="Server clock" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat label="Base price" value={formatInr(Math.max(10, Math.round((lot.price * 0.4) / 5) * 5))} sub="Set by the owner" />
        <Stat label="Next bid" value={formatInr(lot.price + step)} sub={`Min step ${formatInr(step)}`} />
      </View>
      <Note kind="info" title="Highest bid wins at the end of 24 hours">A bid in the last 5 minutes restarts a 5 minute clock. The owner receives the price minus a 5% fee.</Note>
      {mine ? <Note kind="success" title="You have a maximum on this lot">Your maximum is hidden. You only pay the second-highest bid plus one step.</Note> : <Note kind="info" title="No bid from you yet">Set a private maximum. You only pay the second-highest bid plus one step.</Note>}
      <H>Skills</H>
      <Panel><Radar values={skills.map((s) => s[1])} labels={skills.map((s) => s[0])} /></Panel>
      <Panel>
        <Row2 title="Potential" right="Rising" rightTone={color.action} />
        <Sep />
        <Row2 title="Contract" right="Permanent" />
      </Panel>
    </AppScreen>
  );
}

// 11 /market/my-bids
export function MyBids() {
  const { bids, reserved } = useSession();
  return (
    <AppScreen title="My bids" tab="Market" subtitle={`${formatInr(reserved)} reserved`} footer={bids.length ? undefined : <Cta to={R.market} replace label="Browse auctions" />}>
      <Seg options={['Leading', 'Outbid', 'History']} active="Leading" />
      {bids.length === 0 ? <Note kind="info" title="No bids yet">Find a player in the market and place a private maximum. Nothing is reserved until you confirm.</Note> : null}
      {bids.map((b) => (
        <Panel key={b.id} tone={color.action}>
          <Row2 to={`/market/${b.id}`} title={b.name} sub={`${b.role} · ends in ${listings.find((l) => l.id === b.id)?.ends ?? '—'}`} right={formatInr(b.max)} rightTone={color.credits} />
          <Row2 title="Bid placed" sub={`Your private maximum: ${formatInr(b.max)} · result when the auction closes`} badge="Pending" />
        </Panel>
      ))}
      <Note kind="info" title="Prior maximums stay private">Rivals never see your maximum, even after a lot ends.</Note>
    </AppScreen>
  );
}

// 12 /squad/[playerId]/sell
export function SellPlayer() {
  return (
    <AppScreen title="Sell Sam Reyes" subtitle="Batter · 63 · bench" footer={<><Cta to={R.myListings} replace label="Confirm sale" tone="danger" sub="This cannot be undone" /><Cta onPress={back} label="Cancel" tone="secondary" /></>}>
      <Seg options={['List for sale', 'Release']} active="List for sale" />
      <Panel>
        <H>Base price</H>
        <Big size={30} tone={color.credits}>{formatInr(60)}</Big>
        <P>Bidding starts here. Every listing runs 24 hours and the highest bid wins.</P>
      </Panel>
      <Panel>
        <Row2 title="Sale price (example)" right="₹1 Cr" />
        <Row2 title="Market fee 5%" right="−₹5 L" rightTone={color.danger} />
        <Sep />
        <Row2 title="You receive" right="₹95 L" rightTone={color.action} />
      </Panel>
      <Note kind="error" title="Release is different">Releasing removes him for no payment. Use sell to receive the net price.</Note>
      <Note kind="locked" title="Starters need a replacement">If a player is in your XI you must set a new lineup first.</Note>
    </AppScreen>
  );
}

// 13 /market/my-listings
export function MyListings() {
  const { listings: mine } = useSession();
  return (
    <AppScreen title="My listings" tab="Market">
      <Seg options={['Open', 'Closed']} active="Open" />
      {mine.map((l) => (
        <Panel key={l.name} tone={color.action}>
          <Row2 title={l.name} sub={`Base price ${formatInr(l.base)} · no bids yet`} right={l.dur} badge="Open" />
        </Panel>
      ))}
      <Panel>
        <Row2 title="Sam Reyes" sub="Base price ₹60 L · no bids yet" right="22h" badge="Open" />
        <Cta label="Cancel listing" tone="secondary" onPress={() => { session.setFlag('cancel:Sam Reyes'); haptic('tap'); toast('Listing cancelled. Sam Reyes is back in your squad.'); }} />
      </Panel>
      <Panel>
        <Row2 title="Omar Pike" sub="Top bid ₹1.1 Cr · 4 bids" right="2h 10m" badge="Bids" />
        <Note kind="locked" title="Cannot cancel after the first bid">This keeps auctions fair for bidders.</Note>
      </Panel>
      <Panel>
        <Row2 title="Noor Calder" sub="Sold · ₹20 L · you received ₹19 L after the 5% fee" right="Sold" rightTone={color.action} />
        <Sep />
        <Row2 title="Ben Adeyemi" sub="No bids in 24 hours. Back in your squad." right="Expired" />
      </Panel>
    </AppScreen>
  );
}

// 14 /market/transfers
export function Transfers() {
  const { squad, listings: mine } = useSession();
  const [f, setF] = useState<'All' | 'Bought' | 'Sold'>('All');
  const rows = [
    ...squad.map((id) => STARTER_POOL.find((p) => p.id === id)).filter((p) => !!p).map((p) => ({ kind: 'Bought', name: p!.name, sub: `Starter pool · price ${formatInr(p!.price)} · fee ₹0`, tone: color.credits as string })),
    ...mine.map((l) => ({ kind: 'Listed', name: l.name, sub: `Base price ${formatInr(l.base)} · open for ${l.dur}`, tone: color.info as string })),
  ].filter((r) => f === 'All' || (f === 'Bought' ? r.kind === 'Bought' : r.kind === 'Sold'));
  return (
    <AppScreen title="Transfers" tab="Market" subtitle="Receipts are final">
      <Seg options={['All', 'Bought', 'Sold']} active={f} onChange={(o) => setF(o as typeof f)} />
      {rows.length === 0 ? <Note kind="info" title="No transfers yet">Players you sign, buy or sell will be listed here with the price and fee.</Note> : null}
      {rows.map((r) => (
        <Panel key={r.kind + r.name}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Tag label={r.kind} tone={r.tone} /></View>
          <Row2 to={R.player} title={r.name} sub={r.sub} chevron />
        </Panel>
      ))}
      <Note kind="info" title="Archived profiles">Players who left your club stay viewable as read-only history.</Note>
    </AppScreen>
  );
}
