import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { haptic } from '@/lib/motion';

import { StadiumBanner, tierOf } from '@/components/ui/art';
import { Crest } from '@/components/ui/icons';
import { AppScreen, Big, Cta, Field, Hero, Note, P, Panel, Row2, Sep, Stat, Tag } from '@/components/ui/kit';

import { go } from '@/lib/nav';
import { formatInr, formatInrSpoken } from '@/lib/money';
import { blockReason, DRAFT, evaluate, kindOf, STARTER_POOL, SUGGESTED } from '@/lib/starterDraft';
import { clubNameError, opponentOf, session, useSession } from '@/lib/session';
import { R } from '@/lib/routes';
import { color } from '@/theme/tokens';

// 01 /welcome: first screen and sign-up in one. Terms + 13+ confirmation, then Google. No separate account screen.
export function Welcome({ notice }: { notice?: { title: string; body: string } } = {}) {
  const [agree, setAgree] = useState(!!notice);
  const [email, setEmail] = useState('');
  const [emailMode, setEmailMode] = useState(false);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const why = agree ? undefined : 'Tick the box to continue';
  return (
    <AppScreen
      title="Boundary"
      back={false}
      footer={
        emailMode ? (
          <>
            <Cta label="Send sign-in code" disabled={!agree || !emailOk} sub={why ?? (emailOk ? undefined : 'Enter a valid email')} onPress={() => go(R.setupClub)} />
            <Cta tone="secondary" label="Use Google instead" onPress={() => setEmailMode(false)} />
          </>
        ) : (
          <>
            <Cta label="Continue with Google" disabled={!agree} sub={why} onPress={() => go(R.setupClub)} />
            <Cta tone="secondary" label="Continue with email" disabled={!agree} onPress={() => setEmailMode(true)} />
          </>
        )
      }>
      <Hero h={200} tint="#2B2F9E">
        <StadiumBanner />
        <Big size={34}>Run a T20 club.</Big>
        <P muted={false}>Bid in global auctions. Set your plan. Call the big moments live.</P>
      </Hero>
      {notice ? <Note kind="error" title={notice.title}>{notice.body}</Note> : null}
      <Panel>
        <Row2 icon="whistle" title="Management only" sub="You make the calls. No batting or bowling minigame." />
        <Sep />
        <Row2 icon="shield" title="Free, fair, permanent" sub="Nothing can be bought for an edge. Your club stays yours." />
        <Sep />
        <Pressable onPress={() => { haptic('tap'); setAgree(!agree); }} accessibilityRole="checkbox" accessibilityState={{ checked: agree }} accessibilityLabel="I am 13 or older and agree to the Terms and Privacy Policy" style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 28, height: 28, borderWidth: 2, borderRadius: 3, borderColor: agree ? color.action : color.border, backgroundColor: agree ? color.action : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {agree ? <Text style={{ color: color.actionText, fontSize: 18, fontWeight: '900' }}>✓</Text> : null}
          </View>
          <Text style={{ flex: 1, color: color.text, fontSize: 14, fontWeight: '700' }}>I am 13 or older and agree to the Terms and Privacy Policy</Text>
        </Pressable>
      </Panel>
      {emailMode ? <Field email label="EMAIL" value={email} onChangeText={setEmail} placeholder="you@example.com" hint="We email you a one-time code. No password to remember." error={email.length > 5 && !emailOk ? 'Enter a valid email address.' : undefined} /> : null}
      <P>We never post for you. Already have a club? Sign in with the same account to bring it back.</P>
    </AppScreen>
  );
}

// 03 /setup/club
export function SetupClub() {
  const { clubName, city } = useSession();
  const nameErr = clubNameError(clubName);
  const cityErr = city.trim().length < 2 ? 'Enter a city.' : undefined;
  return (
    <AppScreen title="Create your club" subtitle="Last step" footer={<><Cta label="Create club" disabled={!!nameErr || !!cityErr} onPress={() => { const r = evaluate([...SUGGESTED]); session.signSquad([...SUGGESTED], r.spent); session.completeOnboarding(); go(R.home, true); }} /></>}>
      <View style={{ alignItems: 'center', paddingVertical: 8 }}><Crest name={nameErr ? 'Your Club' : clubName.trim()} size={104} /></View>
      <Field label="CLUB NAME" value={clubName} onChangeText={(t) => session.setClub(t, city)} maxLength={24} error={nameErr} hint="3 to 24 letters. Checked for suitability when you create it." right={`${clubName.trim().length}/24`} />
      <Field label="CITY" value={city} onChangeText={(t) => session.setClub(clubName, t)} maxLength={24} error={cityErr} />
      <Panel>
        <Row2 to={R.setupSquad} icon="user" title="Squad: recommended" sub={`${SUGGESTED.length} balanced players. Tap to pick your own.`} chevron />
      </Panel>
      <Note kind="info" title="Permanent identity">Your club name and crest stay with your history. Changing later is limited.</Note>
    </AppScreen>
  );
}

// 04 /setup/squad: starts from the recommended squad (already valid), so the default action is one tap. Fixed-price pool, no auction, no rerolls.
export function SetupSquad() {
  const [ids, setIds] = useState<string[]>([...SUGGESTED]);
  const [adding, setAdding] = useState<'all' | 'bat' | 'keep' | 'all-r' | 'bowl'>('all');
  const e = evaluate(ids);
  const filters = [['All', 'all'], ['Bat', 'bat'], ['Keep', 'keep'], ['AR', 'all-r'], ['Bowl', 'bowl']] as const;
  const pool = STARTER_POOL.filter((p) => adding === 'all' || kindOf(p.role) === (adding === 'all-r' ? 'all' : adding)).slice().sort((x, y) => Number(ids.includes(y.id)) - Number(ids.includes(x.id)) || y.rating - x.rating);
  const toggle = (id: string) => { haptic('tap'); setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])); };
  const confirm = () => { session.signSquad(ids, e.spent); session.completeOnboarding(); go(R.home, true); };
  const rowStyle = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, minHeight: 52 };
  return (
    <AppScreen
      title="Your squad"
      appHeader
      back={false}
      subtitle="Tap players to sign or release"
      footer={
        <>
          <Cta disabled={!e.valid} onPress={confirm} label="Confirm squad" sub={e.valid ? undefined : `Fix: ${e.firstProblem}`} />
          <Cta tone="secondary" label="Use recommended squad" onPress={() => { setIds([...SUGGESTED]); }} />
        </>
      }>
      <Panel tone={e.valid ? color.action : color.live}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Stat label="PLAYERS" value={`${e.picks.length}/${DRAFT.max}`} />
          <View style={{ width: 8 }} />
          <Stat label="KEPT FOR AUCTIONS" value={formatInr(e.left)} tone={e.left < 0 ? color.danger : color.credits} />
        </View>
        <Text accessibilityRole="summary" style={{ color: e.valid ? color.action : color.live, fontSize: 14, fontWeight: '800' }}>{e.valid ? '✓ Squad is ready to play' : `○ ${e.firstProblem}`}</Text>
      </Panel>

      <View style={{ flexDirection: 'row', gap: 6 }}>
        {filters.map(([label, k]) => {
          const on = adding === k;
          const n = k === 'all' ? ids.length : e.picks.filter((p) => kindOf(p.role) === (k === 'all-r' ? 'all' : k)).length;
          return (
            <Pressable key={k} onPress={() => setAdding(k)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${label}, ${n} signed`} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: on ? color.action : color.border, borderRadius: 3, backgroundColor: on ? 'rgba(61,220,132,0.12)' : 'transparent' }}>
              <Text style={{ color: on ? color.action : color.text, fontWeight: '800', fontSize: 14 }}>{label} {n}</Text>
            </Pressable>
          );
        })}
      </View>
      <Panel>
        {pool.map((p, i) => {
          const signed = ids.includes(p.id);
          const why = signed ? undefined : blockReason(ids, p);
          const t = tierOf(p.rating);
          return (
            <View key={p.id}>
              {i ? <Sep /> : null}
              <Pressable disabled={!!why} onPress={() => { haptic(signed ? 'tap' : 'good'); toggle(p.id); }} accessibilityRole="checkbox" accessibilityState={{ checked: signed, disabled: !!why }} accessibilityLabel={`${p.name}, ${p.role}, rating ${p.rating}, ${formatInrSpoken(p.price)}. ${signed ? 'Signed. Tap to release.' : why ?? 'Tap to sign.'}`} style={[rowStyle, { opacity: why ? 0.45 : 1 }]}>
                <View style={{ width: 24, height: 24, borderRadius: 4, borderWidth: 2, borderColor: signed ? color.action : color.border, backgroundColor: signed ? color.action : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {signed ? <Text style={{ color: '#0B0C12', fontWeight: '900', fontSize: 15, lineHeight: 18 }}>✓</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: color.text, fontWeight: '800', fontSize: 15 }}>{p.name}</Text>
                  <P>{p.role} · {p.rating} {t.name}{why ? ` · ${why}` : ''}</P>
                </View>
                <Text style={{ color: color.credits, fontWeight: '900', fontSize: 14 }}>{formatInr(p.price)}</Text>
              </Pressable>
            </View>
          );
        })}
      </Panel>
      <P>Same fixed prices for every new manager. No auction, no rerolls.</P>
    </AppScreen>
  );
}

// 07 /activity: built from what this club actually did (prototype session). The server will own the real feed.
type FeedItem = { t: string; s: string; w: string; icon: 'swap' | 'clock' | 'check' | 'trophy' | 'user'; to: string; unread?: boolean };
export function Activity() {
  const { flags, bids, listings, squad, won, lost, round, lineupSaved, clubName, results } = useSession();
  const allRead = !!flags.allRead;
  const feed: FeedItem[] = [
    ...(lineupSaved ? [] : [{ t: `Lineup due · Round ${Math.min(round, 7)}`, s: `Monsoon Cup · vs ${opponentOf(round)}`, w: 'Next', icon: 'clock' as const, to: R.lineup, unread: true }]),
    ...bids.map((b) => ({ t: 'Bid placed', s: `${b.name} · private maximum ${formatInr(b.max)} reserved`, w: 'Recent', icon: 'swap' as const, to: `/market/${b.id}`, unread: true })),
    ...results.map((r) => ({ t: r.startsWith('Won') ? 'Auction won' : 'Auction lost', s: r, w: 'Recent', icon: (r.startsWith('Won') ? 'trophy' : 'swap') as 'trophy' | 'swap', to: r.startsWith('Won') ? R.squad : R.market })),
    ...listings.map((l) => ({ t: 'Player listed', s: `${l.name} · base price ${formatInr(l.base)} · 24 hours`, w: 'Recent', icon: 'check' as const, to: R.myListings })),
    ...(won + lost > 0 ? [{ t: 'Match played', s: `${clubName} · ${won} won, ${lost} lost so far`, w: 'Recent', icon: 'trophy' as const, to: R.season }] : []),
    ...(squad.length ? [{ t: 'Squad signed', s: `${squad.length} players joined ${clubName}`, w: 'Earlier', icon: 'user' as const, to: R.squad }] : []),
    { t: 'Welcome to Boundary', s: 'Your club is created. Win your first match for a welcome bonus.', w: 'Earlier', icon: 'check', to: R.season },
  ];
  const fresh = allRead ? 0 : feed.filter((f) => f.unread).length;
  return (
    <AppScreen tab="Home" title="Activity" back right={fresh ? <Tag label={`${fresh} new`} tone={color.live} /> : undefined}>
      <Panel>
        {feed.map((f, i) => (
          <View key={`${i}-${f.t}${f.s}`}>{i ? <Sep /> : null}<Row2 to={f.to} icon={f.icon} title={f.t} sub={f.s} right={f.w} chevron badge={f.unread && !allRead ? 'New' : undefined} /></View>
        ))}
      </Panel>
      <Panel>
        <Row2 to={R.missed} icon="alert" title="Missed a match?" sub="Your saved plan plays it. See the recap." chevron />
      </Panel>
      <Note kind="info" title="Older items">Items older than 30 days live in History, with their read state kept.</Note>
      <Cta label={allRead ? 'All read' : 'Mark all as read'} tone="secondary" disabled={allRead || !fresh} onPress={() => { session.setFlag('allRead'); haptic('tap'); }} />
    </AppScreen>
  );
}
