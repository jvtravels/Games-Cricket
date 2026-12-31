import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { StadiumBanner } from '@/components/ui/art';
import { Crest, Glyph } from '@/components/ui/icons';
import { AppScreen, Big, Cta, H, Hero, Note, P, Panel, Row2, Sep, Seg, Stat, Tag } from '@/components/ui/kit';
import { Confetti, CountUp, Pop } from '@/components/ui/motion';
import { haptic } from '@/lib/motion';
import { useXI } from '@/lib/xi';

import { go } from '@/lib/nav';
import { isWelcomeMatch, opponentOf, session, useSession, WELCOME_BONUS_COINS } from '@/lib/session';
import { R } from '@/lib/routes';
import { color } from '@/theme/tokens';

const VS = ({ a = 'Harbour Kings', b = 'Riverside Comets' }: { a?: string; b?: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }}>
    <View style={{ alignItems: 'center', gap: 4 }}><Crest name={a} size={64} /><Text style={{ color: color.text, fontWeight: '800', fontSize: 13 }}>{a}</Text></View>
    <Text style={{ color: color.textFaint, fontWeight: '900', fontSize: 18 }}>VS</Text>
    <View style={{ alignItems: 'center', gap: 4 }}><Crest name={b} size={64} /><Text style={{ color: color.text, fontWeight: '800', fontSize: 13 }}>{b}</Text></View>
  </View>
);

// 29 /fixtures/[id]/lobby
export function Lobby() {
  const { round } = useSession();
  const { xi: lineupXI } = useXI();
  return (
    <AppScreen title="Match lobby" subtitle={`Monsoon Cup · Round ${round}`} footer={<Cta onPress={() => { session.startMatch(); go(R.toss, true); }} label="Confirm lineup" sub="Locks at 18:45, before the 19:00 toss" />}>
      <Hero h={190} tint="#14257A"><StadiumBanner /><VS b={opponentOf(round)} /></Hero>
      <View style={{ flexDirection: 'row', gap: 8 }}><Stat label="Pitch" value="Balanced" sub="Even bat and ball" /><Stat label="Toss" value="19:00" sub="Lineup locks 18:45" tone={color.live} /></View>
      <H right="11 + 5">Eligible XI</H>
      <Panel>
        {lineupXI.slice(0, 5).map((p, i) => <View key={p.n}>{i ? <Sep /> : null}<Row2 title={p.n} sub={p.role} right={String(p.r)} /></View>)}
        <P>+ 6 more in your XI</P>
      </Panel>
      {isWelcomeMatch(round) ? <Note kind="success" title="Welcome match">A labelled House club that is weaker than a typical rival, so your first match is winnable. Same rules as every match, nothing hidden. Win or lose, you earn the welcome reward.</Note> : null}
      <Note kind="info" title="Auto fallback">If you do not confirm, your saved lineup and plan are used. You will see it here.</Note>
    </AppScreen>
  );
}

// 30 /matches/[id]/toss
export function Toss() {
  const { round, clubName } = useSession();
  const opp = opponentOf(round);
  return (
    <AppScreen title="Toss" subtitle={`${opp} won the toss`} back={false} live>
      <Panel style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: color.coins, alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 30px rgba(255,209,102,0.5)' }}><Glyph name="ball" size={42} color="#5B3A00" /></View>
        <Big size={26}>They chose to bowl</Big>
        <P>{clubName} bat first.</P>
      </Panel>
      <Note kind="info" title="Only the toss winner decides">If you won, you would choose within 15 seconds. If time ran out, the default is to bowl.</Note>
      <Panel><Row2 to={R.live} replace title="Auto continue" sub="Lobby closes and the match starts" right="12s" rightTone={color.live} /></Panel>
    </AppScreen>
  );
}

// 34 /matches/[id]/impact
export function Impact() {
  return (
    <AppScreen title="Impact player" subtitle="One swap per match" back={false} live footer={<><Cta to={R.live} replace label="Confirm swap" /><Cta to={R.live} replace label="Not now" tone="secondary" /></>}>
      <Panel>
        <H>Out</H>
        <Row2 title="Ben Adeyemi" sub="All-rounder · 61 · not batting now" />
      </Panel>
      <View style={{ alignItems: 'center' }}><Glyph name="swap" size={26} color={color.info} /></View>
      <Panel tone={color.action}>
        <H>In</H>
        <Row2 title="Noor Calder" sub="Pace bowler · 55 · bench" right="Legal" rightTone={color.action} />
      </Panel>
      <Note kind="success" title="Legality check passed">Overseas and bowling-quota rules still hold after this change.</Note>
      <Note kind="locked" title="Rules">The active batter cannot be swapped out. You cannot swap twice.</Note>
    </AppScreen>
  );
}

// 36 /matches/[id]/scorecard
export function Scorecard() {
  const { phase, summary, clubName, round } = useSession();
  const bat = [['Kai Brannigan', '41', '26', '4', '2'], ['Dev Okonkwo', '33', '24', '3', '1'], ['Nico Haldane', '18', '9', '1', '1'], ['Eli Marchetti', '12', '10', '1', '0']];
  const th = { color: color.textFaint, fontSize: 10, fontWeight: '900' as const, width: 30, textAlign: 'right' as const };
  const td = { color: color.text, fontSize: 13, fontWeight: '800' as const, width: 30, textAlign: 'right' as const, fontVariant: ['tabular-nums' as const] };
  return (
    <AppScreen title="Scorecard" subtitle={summary ? `${clubName} ${summary.my}` : 'Harbour Kings 168/6 (20.0)'} footer={phase === 'inMatch' ? <Cta onPress={() => { session.finishMatch(true); go(R.result, true); }} label="Finish match" sub="Prototype shortcut: the server ends real matches" /> : undefined}>
      {summary ? (
        <>
          <Panel><Row2 title={clubName} right={summary.my} /><Row2 title={opponentOf(round)} right={summary.opp} /><Sep /><Row2 title="Result" right={summary.margin} /><Row2 title="Star of the match" right={summary.star} /></Panel>
          <Note kind="info" title="Player-by-player card is not built yet">The prototype engine produces team totals only. The real card comes from the server&apos;s ball-by-ball record.</Note>
        </>
      ) : (
        <>
      <Seg options={['1st inn', '2nd inn', 'Balls']} active="1st inn" />
        <Panel>
          <View style={{ flexDirection: 'row' }}><Text style={{ flex: 1, color: color.textFaint, fontSize: 10, fontWeight: '900' }}>BATTING</Text>{['R', 'B', '4s', '6s'].map((h) => <Text key={h} style={th}>{h}</Text>)}</View>
          {bat.map((r) => <View key={r[0]} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' }}><Text style={{ flex: 1, color: color.text, fontSize: 13, fontWeight: '700' }}>{r[0]}</Text>{r.slice(1).map((c, i) => <Text key={i} style={td}>{c}</Text>)}</View>)}
          <P>Extras 9 (w 5, nb 1, lb 3) · Total 168/6 (20.0 overs)</P>
        </Panel>
        <Panel>
          <View style={{ flexDirection: 'row' }}><Text style={{ flex: 1, color: color.textFaint, fontSize: 10, fontWeight: '900' }}>BOWLING</Text>{['O', 'R', 'W'].map((h) => <Text key={h} style={th}>{h}</Text>)}</View>
          {[['R. Sandhu', '4.0', '31', '2'], ['A. Kolte', '4.0', '39', '1']].map((r) => <View key={r[0]} style={{ flexDirection: 'row', minHeight: 40, alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' }}><Text style={{ flex: 1, color: color.text, fontSize: 13, fontWeight: '700' }}>{r[0]}</Text>{r.slice(1).map((c, i) => <Text key={i} style={td}>{c}</Text>)}</View>)}
        </Panel>
        </>
      )}
      <Note kind="locked" title="Final and immutable">A completed scorecard never changes. Overs are shown as 19.4 = 19 overs and 4 balls.</Note>
    </AppScreen>
  );
}

// 37 /fixtures/[id]/result
export function MatchResult() {
  const { round, clubName, summary } = useSession();
  const opp = opponentOf(round);
  const won = summary?.won ?? true;
  useEffect(() => { haptic(won ? 'big' : 'tap'); }, [won]);
  return (
    <AppScreen title="Result" subtitle={`Monsoon Cup · Round ${round}`} footer={<><Cta onPress={() => { session.nextFixture(); go(R.home, true); }} label="Back to Home" /><Cta to={R.plan} label="Adjust my match plan" tone="secondary" /><Cta to={R.scorecard} label="View scorecard" tone="secondary" /></>}>
      <Hero h={210} tint="#0E5A3A">
        <StadiumBanner />
        {won ? <Confetti /> : null}
        <Tag label={won ? 'Won' : 'Lost'} tone={won ? color.action : color.danger} solid />
        <Big size={30}>{clubName} {summary?.margin ?? 'won by 14 runs'}</Big>
        {summary ? <P muted={false}>Star of the match: {summary.star}</P> : null}
      </Hero>
      {round === 1 && won ? <Panel tone={color.coins}><Row2 icon="trophy" title="Badge: First Win" sub="Added to your trophy cabinet" right="New" rightTone={color.coins} /></Panel> : null}
      <Panel>
        <Row2 title={clubName} right={summary?.my ?? '168/6'} /><Row2 title={opp} right={summary?.opp ?? '154/8'} />
      </Panel>
      <H>What decided it</H>
      <Panel>
        {summary ? summary.notes.map((n, i) => <View key={n}>{i ? <Sep /> : null}<Row2 icon={i === 0 && won ? 'check' : 'info'} title={n} /></View>) : <><Row2 icon="check" title="Attack over 15 paid off" sub="14 runs, one wicket lost" /><Sep /><Row2 icon="info" title="Saved plan used in overs 9 to 10" sub="You were offline. Auto plan applied." /></>}
      </Panel>
      <H>Rewards</H>
      <Panel>
        <View accessible accessibilityLabel="Match reward, plus 40 coins. Granted once." style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View><Text style={{ color: color.text, fontSize: 15, fontWeight: '800' }}>Match reward</Text><Text style={{ color: color.textMuted, fontSize: 12 }}>Granted once. No duplicate.</Text></View>
          <CountUp to={40} prefix="+" format={(n) => `${n} coins`} style={{ color: color.coins, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] }} />
        </View>
        {isWelcomeMatch(round) ? <><Sep /><Row2 icon="check" title="Welcome match bonus" sub="For playing your first match, win or lose" right={`+${WELCOME_BONUS_COINS} coins`} rightTone={color.coins} /></> : null}
      </Panel>
    </AppScreen>
  );
}

// 38 /seasons/[id]/result
export function SeasonResult() {
  return (
    <AppScreen tab="Leagues" title="Season 1 complete" subtitle="Monsoon Cup" footer={<><Cta to={R.recap} label="Season recap" tone="secondary" /><Cta to={R.leagues} replace label="Join next season" sub="Free · you choose" /><Cta to={R.leagues} replace label="Not now" tone="secondary" /></>}>
      <Hero h={220} tint="#6B4A00">
        <Confetti count={40} height={220} />
        <Pop k="trophy"><View style={{ alignItems: 'center', gap: 6 }}><Glyph name="trophy" size={64} color={color.coins} /><Big size={28} tone={color.coins}>Champions</Big><P muted={false}>Harbour Kings finished 1st</P></View></Pop>
      </Hero>
      <View style={{ flexDirection: 'row', gap: 8 }}><Stat label="Rank" value="1st" tone={color.action} /><Stat label="Record" value="6-1" /><Stat label="NRR" value="+0.91" /></View>
      <Panel><Row2 title="Champion reward" sub="One time, paid in play money" right="₹10 Cr" rightTone={color.credits} /></Panel>
      <Note kind="info" title="Abandoned playoff?">If a playoff could not be played, we show exactly how the winner was decided.</Note>
    </AppScreen>
  );
}
