import { useState } from 'react';
import { Text, View } from 'react-native';

import { Crest, CoinIcon, Glyph, RupeeIcon } from '@/components/ui/icons';
import { AppScreen, Big, Cta, Field, H, Note, P, Panel, Row2, Sep, Stat, Tag } from '@/components/ui/kit';
import { back } from '@/lib/nav';
import { R } from '@/lib/routes';
import { formatInr } from '@/lib/money';
import { haptic } from '@/lib/motion';
import { session, useSession } from '@/lib/session';
import { toast } from '@/lib/toast';
import { color } from '@/theme/tokens';

// 39 /club/history
export function ClubHistory() {
  const [q, setQ] = useState('');
  const { clubName, won, lost, squad } = useSession();
  const played = won + lost;
  const match = (t: string) => t.toLowerCase().includes(q.trim().toLowerCase());
  const seasonRow = match('Season 1 Monsoon Cup');
  return (
    <AppScreen tab="Club" title="History" subtitle={`${clubName} · since Season 1`}>
      <Field label="SEARCH" value={q} onChangeText={setQ} placeholder="Search seasons or players" />
      {seasonRow ? (
        <Panel tone={color.coins}>
          <Row2 icon="trophy" title="Season 1 · Monsoon Cup" sub={played ? `In progress · ${won} won, ${lost} lost` : 'In progress · no matches played yet'} right="Live" rightTone={color.action} chevron to={R.season} />
        </Panel>
      ) : <Note kind="info" title="Nothing found">No season or player matches that search.</Note>}
      <H>Player careers</H>
      <Panel>
        {played === 0 && squad.length === 0 ? <P>Careers start when your players play.</P> : <P>{played ? `${played} match${played > 1 ? 'es' : ''} played so far. Player stats appear in the real card once the server records each ball.` : 'No matches played yet.'}</P>}
      </Panel>
      <Note kind="info" title="Earlier seasons">When you have more seasons they load as you scroll. Nothing is ever reset.</Note>
    </AppScreen>
  );
}

// 41 /wallet
export function Wallet() {
  const { purse, reserved, coins, bids, won, lost } = useSession();
  return (
    <AppScreen tab="Club" title="Wallet" subtitle="Two separate balances">
      <Panel tone={color.credits}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><RupeeIcon size={26} /><Text style={{ color: color.textMuted, fontWeight: '800', fontSize: 13 }}>PURSE · PLAY MONEY</Text></View>
        <Big tone={color.credits}>{formatInr(purse)}</Big>
        <Row2 title="Available" right={formatInr(purse - reserved)} /><Row2 title="Reserved in bids" right={formatInr(reserved)} />
      </Panel>
      <Panel tone={color.coins}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><CoinIcon size={26} /><Text style={{ color: color.textMuted, fontWeight: '800', fontSize: 13 }}>COINS · COSMETICS ONLY</Text></View>
        <Big tone={color.coins}>{coins}</Big>
      </Panel>
      <Note kind="locked" title="No conversion">Purse and coins never exchange. Neither can be cashed out.</Note>
      <H>Ledger</H>
      <Panel>
        {bids.map((b, i) => <View key={b.id}>{i ? <Sep /> : null}<Row2 title={`Bid reserved · ${b.name}`} sub="Purse" right={`−${formatInr(b.max)}`} rightTone={color.danger} /></View>)}
        {won + lost > 0 ? <><Sep /><Row2 title="Match rewards" sub={`Coins · ${won + lost} match${won + lost > 1 ? 'es' : ''}`} right={`+${(won + lost) * 40 + 60}`} rightTone={color.action} /></> : null}
        {!bids.length && won + lost === 0 ? <P>Nothing yet. Reserves, rewards and purchases will list here.</P> : null}
      </Panel>
      <Row2 to={R.earnPurse} icon="plus" title="Earn purse" sub="Matches, seasons, sales" chevron />
      <Row2 to={R.earn} icon="plus" title="Earn coins" chevron />
      <Row2 to={R.shop} icon="plus" title="Cosmetic shop" chevron />
      <Row2 to={R.buy} icon="shield" title="Store" sub="Not available yet" chevron />
    </AppScreen>
  );
}

// 42 /shop
export function Shop() {
  const items = [['Neon crest frame', 120, false], ['Night kit', 200, false], ['Gold bat trail', 350, true], ['Harbour banner', 90, false]] as const;
  return (
    <AppScreen tab="Club" title="Cosmetic shop" subtitle="Looks only. No gameplay effect." right={<View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><CoinIcon size={18} /><Text style={{ color: color.coins, fontWeight: '900' }}>310</Text></View>}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {items.map((i, k) => (
          <View key={i[0]} style={{ flexBasis: '47%', flexGrow: 1, borderRadius: 16, borderWidth: 1, borderColor: color.border, backgroundColor: 'rgba(15,23,48,0.92)', padding: 12, gap: 8 }}>
            <View style={{ height: 86, borderRadius: 12, alignItems: 'center', justifyContent: 'center', experimental_backgroundImage: `linear-gradient(150deg, hsl(${k * 70 + 210} 70% 40%), #0B1030)` }}><Crest name="Harbour Kings" size={56} /></View>
            <Text style={{ color: color.text, fontWeight: '800', fontSize: 14 }}>{i[0]}</Text>
            {i[2] ? <Tag label="Not enough coins" tone={color.danger} /> : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><CoinIcon size={16} /><Text style={{ color: color.coins, fontWeight: '900' }}>{i[1]}</Text></View>}
            <Cta label={k === 3 ? 'Equip' : 'Buy'} tone={k === 3 ? 'secondary' : 'primary'} disabled={i[2]} />
          </View>
        ))}
      </View>
      <Note kind="success" title="Owned: Harbour banner">Already yours. Tap Equip to use it.</Note>
    </AppScreen>
  );
}

// 43 /wallet/buy
export function BuyDisabled() {
  return (
    <AppScreen tab="Club" title="Buy coins" subtitle="Not available yet">
      <Panel style={{ alignItems: 'center', gap: 8, paddingVertical: 26 }}>
        <Glyph name="shield" size={46} color={color.textMuted} />
        <Big size={22}>Purchases are off</Big>
        <P>Boundary is free to play. Real-money features stay off until they pass independent review.</P>
      </Panel>
      <Note kind="locked" title="What this will never do">Coins will never buy a competitive edge, league entry or purse money.</Note>
      <Cta onPress={back} label="Back to wallet" tone="secondary" />
    </AppScreen>
  );
}

// 44 /wallet/earn
export function Earn() {
  return (
    <AppScreen tab="Club" title="Earn coins" subtitle="Daily rolling cap · server verified">
      <Panel>
        <Row2 title="Today" sub="Coins earned from play" right="40 of 100" />
        <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)' }}><View style={{ width: '40%', height: 8, borderRadius: 4, backgroundColor: color.coins }} /></View>
      </Panel>
      <Panel>
        <Row2 icon="trophy" title="Win a match" right="+40" rightTone={color.coins} />
        <Sep />
        <Row2 icon="check" title="Finish a league season" right="+200" rightTone={color.coins} />
      </Panel>
      <Panel>
        <Row2 icon="info" title="Optional bonus video" sub="Never during a match. Skip any time." />
        <Cta label="Watch (optional)" tone="secondary" onPress={() => toast('No video available right now. You lose nothing by skipping.')} />
      </Panel>
      <Note kind="stale" title="No video available now">Try later. You lose nothing by skipping.</Note>
    </AppScreen>
  );
}

// 45 /promotions
export function Promotions() {
  return (
    <AppScreen tab="Club" title="Promotions" subtitle="Off by default">
      <Note kind="locked" title="No promotions right now">When approved sponsors appear they are labelled Sponsored, with who is paying.</Note>
      <Panel>
        <Tag label="Sponsored · example" tone={color.textMuted} />
        <Row2 to={R.promoClaim} title="Sample partner offer" sub="Paid for by Example Partner · 18+ only" chevron />
        <Row2 icon="alert" title="Report this" sub="Tell us if it is inappropriate" chevron onPress={() => { session.setFlag('report:promo'); haptic('good'); toast('Reported. Staff will review it.'); }} />
      </Panel>
      <Note kind="info" title="Never required">Promotions never gate a league, a match or a purchase.</Note>
    </AppScreen>
  );
}

// 46 /promotions/[id]/claim
export function PromoClaim() {
  return (
    <AppScreen title="Claim offer" subtitle="Terms apply" footer={<Cta label="Claim voucher" disabled />}>
      <Note kind="locked" title="Claims are closed">Promotions are switched off in this build.</Note>
      <Panel>
        <H>Terms</H>
        <P>Offers are separate from play. They cannot be bought, do not affect results and are not a way to enter a league.</P>
        <Row2 title="Already claimed?" sub="Each person can claim once." />
        <Row2 title="Out of stock or expired" sub="Shown here with the reason." />
      </Panel>
    </AppScreen>
  );
}

// Toggle row backed by a prototype flag (the server stores real preferences).
function ToggleRow({ k, title, sub, def = true }: { k: string; title: string; sub?: string; def?: boolean }) {
  const { flags } = useSession();
  const on = flags[k] === undefined ? def : !!flags[k];
  return <Row2 title={title} sub={sub} right={on ? 'On' : 'Off'} rightTone={on ? color.action : color.textMuted} onPress={() => { haptic('tap'); session.setFlag(k, !on); }} />;
}
function InfoRow({ title, sub, text, icon }: { title: string; sub?: string; text: string; icon?: 'info' | 'alert' | 'shield' }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Row2 icon={icon} title={title} sub={sub} chevron onPress={() => setOpen(!open)} />
      {open ? <View style={{ paddingTop: 4, paddingBottom: 8 }}><P muted={false}>{text}</P></View> : null}
    </View>
  );
}
const LANGS = ['English', 'हिन्दी'] as const;

// 47 /settings
export function Settings() {
  const { flags, clubName } = useSession();
  const lang = (flags.lang as string) ?? 'English';
  return (
    <AppScreen tab="Club" title="Settings" subtitle={clubName}>
      <H>Accessibility</H>
      <Panel>
        <ToggleRow k="reduceMotion" title="Reduce motion" sub="Follows your phone, or choose here" def />
        <Sep />
        <Row2 title="Text size" sub="Boundary follows your phone's text size setting" right="System" />
        <Sep />
        <Sep />
        <Row2 to={R.commentary} title="Voice commentary" sub="Off by default. Switch it on in the feed." right="Off" chevron />
      </Panel>
      <H>Notifications</H>
      <Panel>
        <Row2 to={R.notifications} title="Notification settings" sub="Outbid, match start, auction results, quiet hours" chevron />
        <Sep />
        <ToggleRow k="n:reminders" title="Match reminders" />
        <Sep />
        <ToggleRow k="n:outbid" title="Outbid alerts" />
        <Sep />
        <ToggleRow k="n:offers" title="Offers" def={false} />
      </Panel>
      <H>Privacy</H>
      <Panel>
        <Row2 title="Language" right={lang} chevron onPress={() => { const next = LANGS[(LANGS.indexOf(lang as (typeof LANGS)[number]) + 1) % LANGS.length]; session.setFlag('lang', next); toast(next === 'English' ? 'Language: English' : 'Hindi text is not translated yet. Screens stay in English.'); }} />
        <Sep />
        <Row2 title="Export my data" sub={flags.exported ? 'Requested. We will notify you when it is ready.' : 'A file of your club history'} chevron onPress={() => { session.setFlag('exported'); haptic('good'); toast('Export requested. We will notify you when it is ready.'); }} />
        <Sep />
        <Row2 to={R.deleteAccount} title="Delete account" sub="Needs sign-in again to confirm" chevron />
      </Panel>
    </AppScreen>
  );
}

// 48 /support
export function Support() {
  const { flags } = useSession();
  return (
    <AppScreen tab="Club" title="Help and support">
      <Panel>
        <InfoRow icon="info" title="How auctions work" text="Owners list a player with a base price. Every listing runs for 24 hours and the highest bidder wins. Set a private maximum and Boundary bids for you in small steps, and you pay the final price, never more. A bid in the last 5 minutes restarts a 5 minute clock. The sale has a 5% fee." />
        <Sep />
        <InfoRow icon="info" title="How leagues work" text="You play a short season against other clubs. Win for 2 points, and the table decides the champion. Leagues are free to enter." />
        <Sep />
        <InfoRow icon="info" title="Match controls" text="Before a match set your lineup, batting order and plan. During a match you make a call at key overs, or your saved plan plays for you. There is no batting or bowling minigame." />
      </Panel>
      <H>Report</H>
      <Panel>
        <Row2 icon="alert" title={flags['report:support'] ? 'Report sent. Thank you' : 'Report a problem or a club'} sub="Only the evidence you attach is shared" chevron={!flags['report:support']} onPress={flags['report:support'] ? undefined : () => { session.setFlag('report:support'); haptic('good'); toast('Report sent. Staff will review it.'); }} />
        <Sep />
        <Row2 icon="shield" title={flags['appeal'] ? 'Appeal received' : 'Appeal a decision'} chevron={!flags['appeal']} onPress={flags['appeal'] ? undefined : () => { session.setFlag('appeal'); haptic('good'); toast('Appeal received. A different staff member will review it.'); }} />
      </Panel>
      <Note kind="info" title="Fair and private">Reports are reviewed by staff. Names are never shown publicly.</Note>
      <Panel><Row2 title="Service status" sub="All systems working" right="OK" rightTone={color.action} /></Panel>
    </AppScreen>
  );
}

// 49 /staff/economy-lab
export function EconomyLab() {
  const bars = [30, 44, 52, 61, 58, 70, 66, 74];
  return (
    <AppScreen title="Economy lab" subtitle="Staff only · simulation" right={<Tag label="Read only" tone={color.live} />}>
      <Note kind="locked" title="Synthetic data">This is a simulator. It cannot change live balances.</Note>
      <Panel>
        <H>Median purse by season (simulated)</H>
        <View accessible accessibilityLabel="Simulated purse by season, rising" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 110 }}>
          {bars.map((b, i) => <View key={i} style={{ flex: 1, height: b, borderRadius: 4, backgroundColor: color.info }} />)}
        </View>
      </Panel>
      <H>Guardrails</H>
      <Panel>
        <Row2 title="Purse inflation" sub="Limit 8% per season" right="5.1%" rightTone={color.action} />
        <Sep />
        <Row2 title="Auction price spread" sub="Limit 3.0x" right="3.4x" rightTone={color.danger} badge="Breach" />
      </Panel>
    </AppScreen>
  );
}

// 50 /staff/operations
export function Operations() {
  return (
    <AppScreen title="Operations" subtitle="Staff · MFA verified" right={<Tag label="Admin" tone={color.info} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}><Stat label="Queue" value="3" /><Stat label="Alerts" value="1" tone={color.live} /><Stat label="Ledger" value="OK" tone={color.action} /></View>
      <H>Alerts</H>
      <Panel tone={color.live}>
        <Row2 icon="alert" title="Outbox delivery delayed" sub="Push notifications · 6 min behind" right="Open" chevron onPress={() => toast('Push delivery is 6 minutes behind. The worker is retrying; nothing is lost.', 3500)} />
      </Panel>
      <H>Audit log (immutable)</H>
      <Panel>
        <Row2 title="Ledger reconcile" sub="Passed · 02:00" right="OK" rightTone={color.action} />
        <Sep />
        <Row2 title="Report resolved #214" sub="By staff · reason recorded" right="09:12" />
      </Panel>
      <Note kind="locked" title="Remedies need a reason">Every action asks for a written reason and is logged. Not linked from the player app.</Note>
    </AppScreen>
  );
}
