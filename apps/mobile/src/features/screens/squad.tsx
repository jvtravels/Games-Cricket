import { Text, View } from 'react-native';

import { Diamonds, PlayerEmblem, Radar, tierOf } from '@/components/ui/art';
import { Glyph, RoleIcon } from '@/components/ui/icons';
import { AppScreen, Big, Chip, Cta, H, Hero, Note, P, Panel, Row2, Sep, Seg, Stat, Tag } from '@/components/ui/kit';
import { haptic } from '@/lib/motion';
import { toast } from '@/lib/toast';
import { useXI } from '@/lib/xi';
import { back, go } from '@/lib/nav';
import { session, useSession } from '@/lib/session';
import { R } from '@/lib/routes';
import { apiConfigured } from '@/api/config';
import LiveLineup from '@/features/squad/LiveLineup';
import { color } from '@/theme/tokens';

// 16 /players/[id]
export function PlayerProfile() {
  const t = tierOf(74);
  const skills = [['Power', 80], ['Timing', 76], ['Running', 64], ['Temperament', 72], ['Fielding', 60]] as const;
  return (
    <AppScreen title="Kai Brannigan" subtitle="Batter · age 26 · Captain" footer={<><Cta to={R.train} label="Train this player" /><Cta to={R.sell} label="Sell this player" tone="secondary" /></>}>
      <Hero h={150}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <PlayerEmblem name="Kai Brannigan" size={92} accent={t.c} />
          <View style={{ gap: 4 }}><Big size={46}>74</Big><Diamonds n={t.n} color={t.c} /><Tag label={t.name} tone={t.c} /></View>
        </View>
      </Hero>
      <Panel><Radar values={skills.map((s) => s[1])} labels={skills.map((s) => s[0])} /></Panel>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat label="Potential" value="82" sub="Cap for training" />
        <Stat label="Matches" value="31" />
        <Stat label="Strike rate" value="141.2" />
      </View>
      <H>Career</H>
      <Panel>
        <Row2 title="Season 1" sub="412 runs · 3 fifties" right="Current" />
        <Sep />
        <Row2 title="Joined Harbour Kings" sub="Welcome squad" right="Aug 1" />
      </Panel>
      <Note kind="locked" title="Training detail is private">Only you can see this player&apos;s training plan.</Note>
    </AppScreen>
  );
}

// 17 /players/[id]/train
export function Train() {
  return (
    <AppScreen title="Train Kai Brannigan" subtitle="Free · one session each week" footer={<Cta onPress={back} label="Start training" />}>
      <H>Choose a skill</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['Power', 'Timing', 'Running', 'Temperament', 'Fielding'].map((s) => <Chip key={s} label={s} on={s === 'Timing'} />)}
      </View>
      <Panel>
        <Row2 title="Timing" sub="76 now · cap 84 for his age and potential" right="+1 likely" rightTone={color.action} />
        <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)' }}><View style={{ width: '62%', height: 8, borderRadius: 4, backgroundColor: color.info }} /></View>
        <P>XP 62 of 100 to the next point.</P>
      </Panel>
      <Panel>
        <Row2 icon="clock" title="Next session" sub="Available now. Then locked until Monday." />
      </Panel>
      <Note kind="info" title="No paid boosts">Training is free and works the same for every club. Results can be no change.</Note>
      <Note kind="pending" title="Session running" >Shown after you start. Closing the app will not cancel it.</Note>
    </AppScreen>
  );
}


// 18 /squad/lineup
export function Lineup() {
  if (apiConfigured) return <LiveLineup />;
  return <SampleLineup />;
}

function SampleLineup() {
  const { xi: lineupXI, bench } = useXI();
  const { round } = useSession();
  const cap = lineupXI.find((p) => p.tag === 'C')?.n;
  const vc = lineupXI.find((p) => p.tag === 'VC')?.n;
  return (
    <AppScreen title="Lineup" subtitle={`XI + 5 bench · Monsoon Cup R${Math.min(round, 7)}`} footer={<><Cta onPress={() => { session.saveLineup(); go(R.lobby, true); }} label="Save and go to lobby" /><P style={{ textAlign: 'center' }}>Lineup locks at 18:45, 15 minutes before the 19:00 toss (server time). Your saved plan applies if you miss it.</P></>}>
      <Panel tone={color.action}><Row2 title="Valid lineup" sub="1 keeper · 5+ bowling options · 11 players" right="OK" rightTone={color.action} /></Panel>
      <Panel><Row2 to={R.captain} icon="trophy" title="Captain and vice-captain" sub={`${cap ?? '—'} (C) · ${vc ?? '—'} (VC)`} chevron />
      </Panel>
      <H>Match plan</H>
      <Seg options={['Safe', 'Balanced', 'Attack', 'Adaptive']} active="Balanced" />
      <P>Used if you do not step in during the match.</P>
      <Panel>
        <Row2 to={R.plan} icon="swap" title="More options" sub="Batting order, bowling plan, Impact player" chevron />
      </Panel>
      <H right="11/11">Playing XI</H>
      <Panel>
        {lineupXI.map((p, i) => (
          <View key={p.n}>{i ? <Sep /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
              <Text style={{ width: 22, color: color.textFaint, fontWeight: '800' }}>{i + 1}</Text>
              <RoleIcon role={p.role} size={20} />
              <Text style={{ flex: 1, color: color.text, fontWeight: '800', fontSize: 14 }}>{p.n}</Text>
              {p.tag ? <Tag label={p.tag} tone={color.live} /> : null}
              <Text style={{ color: color.text, fontWeight: '900', width: 28, textAlign: 'right' }}>{p.r}</Text>
            </View>
          </View>
        ))}
      </Panel>
      <H right="5/5">Bench</H>
      <Panel>{bench.map((b, i) => <View key={b}>{i ? <Sep /> : null}<Row2 title={b} sub="Tap to bring into the XI" chevron onPress={() => { session.setFlag(`pin:${b}`); haptic('good'); toast(`${b} is in the XI. The lowest-rated player makes way.`); }} /></View>)}</Panel>
      
    </AppScreen>
  );
}

// 19 /squad/order
export function BattingOrder() {
  const { xi: lineupXI } = useXI();
  return (
    <AppScreen title="Batting order" subtitle="Drag, or use the arrow buttons" footer={<><Cta to={R.squad} replace label="Save order" /></>}>
      <Note kind="info" title="Unsaved edits are kept">If you leave, your changes stay here until you save.</Note>
      <Panel>
        {lineupXI.map((p, i) => (
          <View key={p.n}>{i ? <Sep /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: color.text, fontWeight: '900', fontSize: 13 }}>{i + 1}</Text></View>
              <Text style={{ flex: 1, color: color.text, fontWeight: '800', fontSize: 14 }}>{p.n}</Text>
              <View accessibilityRole="button" accessibilityLabel={`Move ${p.n} up`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Glyph name="up" size={20} color={i === 0 ? color.textFaint : color.text} /></View>
              <View accessibilityRole="button" accessibilityLabel={`Move ${p.n} down`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Glyph name="down" size={20} color={i === 10 ? color.textFaint : color.text} /></View>
            </View>
          </View>
        ))}
      </Panel>
    </AppScreen>
  );
}

// 20 /squad/plan
export function Plan() {
  return (
    <AppScreen title="Match plan" subtitle="Your saved policy when you are away" footer={<><Cta to={R.squad} replace label="Save plan" /><P style={{ textAlign: 'center' }}>Saved v7 · 18:02 · server time</P></>}>
      <H>Batting mode</H>
      <Seg options={['Safe', 'Balanced', 'Attack', 'Adaptive']} active="Balanced" />
      <P>Balanced builds steadily and attacks when the rate climbs.</P>
      <H>Bowling mode</H>
      <Seg options={['Control', 'Balanced', 'Wickets']} active="Control" />
      <H>Impact player</H>
      <Seg options={['Auto', 'Manual']} active="Auto" />
      <Panel>
        <Row2 title="Auto" sub="Swaps in the best fit when a batter is dismissed in the first 12 overs." />
      </Panel>
      <Note kind="info" title="If you are offline">This plan plays the match for you. You can still step in live at each over.</Note>
      <Note kind="pending" title="Version check">If another device saved newer, you will see it before overwriting.</Note>
    </AppScreen>
  );
}
