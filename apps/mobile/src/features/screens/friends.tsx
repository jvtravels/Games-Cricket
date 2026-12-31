import { useState } from 'react';
import { Text, View } from 'react-native';

import { Crest } from '@/components/ui/icons';
import { AppScreen, Big, Cta, Field, H, Note, P, Panel, Row2, Sep, Stat, Tag } from '@/components/ui/kit';
import { back, go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { session, useSession } from '@/lib/session';
import { shareText } from '@/lib/share';
import { toast } from '@/lib/toast';
import { haptic } from '@/lib/motion';
import { color } from '@/theme/tokens';

// UI-only mock (ADR 0007). Friends see a value band and rating tier, never players, lineup or tactics.

// /friends
export function Friends() {
  const [fc, setFc] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const clean = fc.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const valid = /^[A-Z]{2}[A-Z0-9]{4}$/.test(clean);
  const code = valid ? `${clean.slice(0, 2)}-${clean.slice(2)}` : '';
  return (
    <AppScreen tab="Club" title="Friends" subtitle="Compare clubs. Players stay private.">
      <Panel tone={color.action}>
        <H>Your friend code</H>
        <Big size={30} tone={color.action}>HK-7Q4M</Big>
        <P>Share it. Both of you must accept before you can see each other.</P>
        <Cta label="Share code" tone="secondary" onPress={() => shareText('Add me on Boundary: friend code HK-7Q4M')} />
      </Panel>
      <Field upper label="ADD A FRIEND" value={fc} onChangeText={(t) => { setFc(t); setSent(null); }} maxLength={7} placeholder="Enter friend code" error={clean.length >= 6 && !valid ? 'Friend codes look like HK-7Q4M.' : undefined} hint="Codes are checked on the server." />
      <Cta tone="secondary" label="Send request" disabled={!valid} onPress={() => { setSent(code); setFc(''); }} />
      {sent ? <Note kind="success" title={`Request sent to ${sent}`}>They must accept before you can see each other.</Note> : null}
      <H>Friends · 3</H>
      <Panel>
        {([['Dockside Lions', '₹180 to 200 Cr', 'W3'], ['Riverside Comets', '₹140 to 160 Cr', 'L1'], ['Northgate Giants', '₹100 to 120 Cr', 'W1']] as const).map(([n, v, s], k) => (
          <View key={n}>
            {k ? <Sep /> : null}
            <Row2 title={n} sub={`Value ${v}`} right={s} rightTone={s[0] === 'W' ? color.action : color.danger} chevron to={R.friendCard} />
          </View>
        ))}
      </Panel>
      <Note kind="info" title="1 request waiting">Marlow Rovers wants to be your friend. Accept or ignore.</Note>
      <Row2 icon="shield" title="Who can see my club" sub="Friends only. Players, lineup and plans are never shown." chevron to={R.settings} />
    </AppScreen>
  );
}

// /friends/card
export function FriendCard() {
  return (
    <AppScreen tab="Club" title="Dockside Lions" subtitle="Friend since Season 1">
      <Panel style={{ alignItems: 'center', gap: 8 }}>
        <Crest name="Dockside Lions" size={72} />
        <Tag label="Rating tier: Gold" tone={color.coins} />
      </Panel>
      <RivalryStrip />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Stat label="SQUAD VALUE" value="₹180 to 200 Cr" tone={color.credits} sub="Updated daily" /></View>
        <View style={{ flex: 1 }}><Stat label="HEAD TO HEAD" value="0 to 0" tone={color.action} sub="No matches yet" /></View>
      </View>
      <Panel>
        <Row2 icon="trophy" title="Trophies" right="1" />
        <Sep />
        <Row2 title="Record this season" right="6W 2L" />
        <Sep />
        <Row2 title="Last meeting" sub="You won by 12 runs" />
      </Panel>
      <Note kind="locked" title="Players stay private">You cannot see their squad, lineup, plans or purse. Neither can they see yours.</Note>
      <Cta label="Challenge to a friendly" onPress={() => { session.setFlag('challenge:Dockside Lions'); haptic('good'); toast('Challenge sent to Dockside Lions. They have 24 hours to accept.'); }} />
      <Cta label="Watch their live match" tone="secondary" onPress={() => go(R.watch)} />
      <Cta label="Gift a cosmetic" tone="secondary" onPress={() => go(R.gift)} />
      <Cta label="Report or block" tone="danger" onPress={() => go(R.friendBlock)} />
    </AppScreen>
  );
}

// /friends/block
export function ReportBlock() {
  const { flags } = useSession();
  const blocked = !!flags['block:Dockside Lions'];
  const reported = !!flags['report:Dockside Lions'];
  return (
    <AppScreen tab="Club" title="Report or block" subtitle="Dockside Lions" footer={<Cta onPress={back} label="Done" tone="secondary" />}>
      <Panel>
        <Row2 icon="alert" title={reported ? 'Reported. Thank you' : 'Report this club'} sub={reported ? 'Staff will review it' : 'Name, crest or behaviour'} chevron={!reported} onPress={reported ? undefined : () => { session.setFlag('report:Dockside Lions'); haptic('good'); toast('Report sent. Staff will review it.'); }} />
        <Sep />
        <Row2 icon="shield" title={blocked ? 'Blocked. Tap to unblock' : 'Block'} sub="They cannot see you, challenge you or send you invites" chevron onPress={() => { session.setFlag('block:Dockside Lions', !blocked); haptic('tap'); toast(blocked ? 'Dockside Lions unblocked.' : 'Dockside Lions blocked.'); }} />
      </Panel>
      <Note kind="info" title="Reports are reviewed by staff">We never tell them who reported. Nothing about your squad is shared.</Note>
      <Text style={{ color: color.textMuted, fontSize: 12 }}>You can unblock here any time.</Text>
    </AppScreen>
  );
}

// /friends/gift. Gifts are cosmetics only. Never coins, purse or players (ADR 0007).
const GIFTS = [['Neon crest frame', 120], ['Night kit', 200], ['Harbour banner', 90]] as const;
export function GiftCosmetic() {
  const { coins, flags } = useSession();
  const [pick, setPick] = useState<string>(GIFTS[0][0]);
  const item = GIFTS.find((g) => g[0] === pick)!;
  const enough = coins >= item[1];
  return (
    <AppScreen
      title="Gift a cosmetic"
      subtitle="To Dockside Lions"
      footer={<Cta label={enough ? `Send gift · ${item[1]} coins` : 'Need more coins'} disabled={!enough} onPress={() => { if (!session.spendCoins(item[1])) return; session.setFlag(`gift:${pick}`); haptic('good'); toast(`${pick} sent to Dockside Lions.`); back(); }} />}>
      <Panel>
        <H>Pick a look</H>
        {GIFTS.map((g, k) => (
          <View key={g[0]}>
            {k ? <Sep /> : null}
            <Row2 title={g[0]} sub={flags[`gift:${g[0]}`] ? 'Sent before' : 'Looks only'} right={pick === g[0] ? `${g[1]} ✓` : String(g[1])} rightTone={pick === g[0] ? color.action : color.coins} chevron onPress={() => { haptic('tap'); setPick(g[0]); }} />
          </View>
        ))}
      </Panel>
      <Panel>
        <Row2 title="They will see" sub="From you, with your club name" />
        <Sep />
        <Row2 title="You pay" sub={`Coins from your balance (${coins} now)`} right={String(item[1])} rightTone={color.coins} />
      </Panel>
      <Note kind="locked" title="What cannot be gifted">Coins, purse and players cannot be sent to another club. A gift cannot be refunded once opened.</Note>
    </AppScreen>
  );
}

// Rivalry strip for a match between two friends. Shown on the friend card and match lobby.
export function RivalryStrip() {
  return (
    <Panel tone={color.live}>
      <H>Rivalry</H>
      <Row2 title="No matches yet" sub="Challenge them to start your head-to-head" right="" />
    </Panel>
  );
}
