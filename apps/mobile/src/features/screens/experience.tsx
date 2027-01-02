import { useState } from 'react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Switch, Text, View } from 'react-native';

import { Crest, Glyph } from '@/components/ui/icons';
import { AppScreen, Big, Chip, Cta, H, Note, P, Panel, Row2, Sep, Stat, Tag } from '@/components/ui/kit';
import { back } from '@/lib/nav';
import { R } from '@/lib/routes';
import { haptic } from '@/lib/motion';
import { session, useSession } from '@/lib/session';
import { shareText } from '@/lib/share';
import { toast } from '@/lib/toast';
import { color } from '@/theme/tokens';

// UI-only mocks for the experience upgrades. Text is sample data. Real versions need server-computed facts from the committed match.

// Weekly rhythm card (for Home)
export function WeekCard() {
  return (
    <View style={{ borderRadius: 16, padding: 12, gap: 4, backgroundColor: 'rgba(15,23,48,0.92)', borderWidth: 1, borderColor: color.border }}>
      <SectionHeading style={{ fontSize: 12 }}>THIS WEEK</SectionHeading>
      <Text style={{ color: color.textMuted, fontSize: 13 }}>2 matches left · 1 training slot · grant in 9 days</Text>
    </View>
  );
}

// /missed — the saved plan played for you
export function MissedMatch() {
  return (
    <AppScreen title="You missed this match" subtitle="Your saved plan played it for you" footer={<Cta label="Update my plan" to={R.plan} />}>
      <Panel tone={color.live}>
        <Big size={24}>Lost by 12 runs</Big>
        <P>Plan v7 chose Balanced for all 20 overs. No Impact player was used.</P>
      </Panel>
      <Note kind="info" title="Suggested fix">Add an Attack plan for overs 16 to 20 and set your Impact player. It takes under a minute.</Note>
      <Row2 title="See what happened" sub="Key moments and commentary" chevron to={R.commentary} />
    </AppScreen>
  );
}

// /notifications
export function NotificationSettings() {
  const [on, setOn] = useState({ match: true, auction: true, quiet: true });
  const rows: [keyof typeof on, string, string][] = [
    ['match', 'My matches', 'Lineup reminder, match start and result'],
    ['auction', 'My auctions', 'Outbid and when a lot you bid on ends'],
    ['quiet', 'Quiet hours', '22:00 to 08:00, nothing sent'],
  ];
  return (
    <AppScreen title="Notifications" subtitle="Few, useful, and tied to a screen">
      <Panel>
        {rows.map(([k, t, s], i) => (
          <View key={k}>
            {i ? <Sep /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 10 }}>
              <View style={{ flex: 1 }}><Text style={{ color: color.text, fontWeight: '800' }}>{t}</Text><Text style={{ color: color.textMuted, fontSize: 12 }}>{s}</Text></View>
              <Switch value={on[k]} onValueChange={(v) => setOn({ ...on, [k]: v })} accessibilityLabel={t} trackColor={{ true: color.action, false: 'rgba(255,255,255,0.2)' }} />
            </View>
          </View>
        ))}
      </Panel>
      <Note kind="info" title="Never during a live decision">We do not send notifications that ask you to spend or buy.</Note>
    </AppScreen>
  );
}

// /watch — spectate a friend's match with preset reactions only
export function Spectate() {
  return (
    <AppScreen title="Watching Dockside Lions" subtitle="Over 12 · Lions 98 for 2" live>
      <Panel><Row2 icon="info" title="You see what the commentary shows" sub="No lineup or plans, same as everyone" /></Panel>
      <Panel>
        <P muted={false}>Lions go after the spinner. Four through cover.</P>
        <Sep />
        <P>Good length, defended back to the bowler.</P>
      </Panel>
      <H>Reactions</H>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {['🔥', '👏', '😮', '😅', 'Well played'].map((r) => <Chip key={r} label={r} />)}
      </View>
      <Note kind="locked" title="Preset reactions only">No free text, so there is nothing to moderate.</Note>
    </AppScreen>
  );
}

// /recap — season recap share card
export function SeasonRecap() {
  return (
    <AppScreen tab="Leagues" title="Season 1 recap" footer={<Cta label="Share recap" onPress={() => shareText('My Boundary season recap: 3rd of 6 in the Monsoon Cup. Free to play.')} />}>
      <Panel tone={color.coins} style={{ alignItems: 'center', gap: 6, paddingVertical: 20 }}>
        <Crest name="Harbour Kings" size={72} />
        <Big size={24}>Harbour Kings</Big>
        <Tag label="3rd of 6 · Monsoon Cup" tone={color.coins} />
      </Panel>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Stat label="RECORD" value="6W 4L" tone={color.action} /></View>
        <View style={{ flex: 1 }}><Stat label="TOP BATTER" value="Brannigan" sub="412 runs" /></View>
      </View>
      <Note kind="info" title="Shareable">The image uses fictional names and your crest only. No real teams or players.</Note>
    </AppScreen>
  );
}

// /offline — state patterns for auction detail, bid and sell
export function StateScreen({ kind = 'offline' }: { kind?: 'offline' | 'error' | 'ended' }) {
  const c = { offline: ['Offline', 'You are offline. You can read, but bids and listings are paused.', 'cloudOff', 'Try again'], error: ['Bid not placed', 'Something went wrong on our side. Your purse was not charged.', 'alert', 'Try again'], ended: ['Auction ended', 'This lot closed while you were looking. Nothing was charged.', 'clock', 'Back to market'] }[kind];
  return (
    <AppScreen title="Arjun Veldt" subtitle="Auction">
      <Panel style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
        <Glyph name={c[2] as 'cloudOff'} size={44} color={color.textMuted} />
        <Big size={22}>{c[0]}</Big>
        <P>{c[1]}</P>
        <View style={{ alignSelf: 'stretch' }}><Cta label={c[3]} onPress={back} /></View>
      </Panel>
      <Note kind="stale" title="Last updated 2 min ago">Prices shown may be out of date until you are back online.</Note>
    </AppScreen>
  );
}
// /delete-account
export function DeleteAccount() {
  const { flags } = useSession();
  const exported = !!flags.exported, signed = !!flags.reauth, pending = !!flags.deleteRequested;
  return (
    <AppScreen
      title="Delete account"
      subtitle="This cannot be undone"
      footer={
        <>
          <Cta label={pending ? 'Deletion scheduled · tap to cancel' : 'Delete my account'} tone="danger" disabled={!signed && !pending} onPress={() => { session.setFlag('deleteRequested', !pending); haptic('tap'); toast(pending ? 'Deletion cancelled.' : 'Deletion scheduled in 7 days. Sign in to cancel.'); }} />
          <Cta label="Keep my account" tone="secondary" onPress={back} />
        </>
      }>
      <Note kind="error" title="You will lose">Your club, squad, trophies, purse and coins. League tables keep an anonymous entry so past results stay intact.</Note>
      <Panel>
        <Row2 title={exported ? 'Data export requested ✓' : 'Export my data first'} sub="A file of your club history" chevron={!exported} onPress={exported ? undefined : () => { session.setFlag('exported'); toast('Export requested. We will notify you when it is ready.'); }} />
        <Sep />
        <Row2 title={signed ? 'Signed in again ✓' : 'Sign in again to confirm'} sub="Required for your safety" chevron={!signed} onPress={signed ? undefined : () => { session.setFlag('reauth'); haptic('good'); toast('Identity confirmed. You can now delete.'); }} />
      </Panel>
      <P>Deletion starts after a 7 day grace period. Sign in during that time to cancel.</P>
    </AppScreen>
  );
}

// Account suspended or locked. Competitive data is read-only for the server; the player can still read the rules and appeal.
export function AccountLocked({ reason = 'suspended' }: { reason?: 'suspended' | 'review' }) {
  const review = reason === 'review';
  return (
    <AppScreen title={review ? 'Account under review' : 'Account suspended'} back={false} footer={<><Cta label="Contact support" to={R.support} /><Cta label="Read the rules" tone="secondary" to={R.support} /></>}>
      <Panel>
        <Row2 icon="shield" title={review ? 'We are checking your account' : 'Your account is suspended'} sub={review ? 'Matches and bids are paused until the check ends. Your club and players are safe.' : 'You cannot play or bid while this lasts. Your club and history are kept.'} />
        <Sep />
        <Row2 icon="info" title="What happens to your club" sub="Scheduled matches use your saved plan. Open bids are held, not lost." />
      </Panel>
      <Note kind="info" title="Want to appeal?">Contact support and quote the reference shown in the email we sent you. A person reads every appeal.</Note>
    </AppScreen>
  );
}
