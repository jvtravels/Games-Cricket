import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SquadStrengthCard } from '@/features/home/SquadStrengthCard';
import { screenBackground } from '@/theme/background';

import { Crest } from '@/components/ui/icons';
import { AppHeader } from '@/components/ui/AppHeader';
import { HeroBackdrop } from '@/components/ui/HeroBackdrop';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { AlertCard, type AlertKind } from '@/features/home/AlertCard';
import { HeroButton } from '@/components/ui/HeroButton';
import { LeagueCard } from '@/features/home/LeagueCard';
import { Plate } from '@/components/ui/Plate';
import { FirstTip } from '@/components/ui/FirstTip';
import { TabBar } from '@/components/ui/primitives';
import { opponentOf, session, useSession } from '@/lib/session';
import { useXI } from '@/lib/xi';
import { color, font, ui } from '@/theme/tokens';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';

const abbr = (n: string) => n.replace(/\(.*\)/, '').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase() || 'CLB';
const BLUE = ui.cyan;
const HEAD = font.display;

// Cut-corner plate used for list rows (same shape as the Squad strength card).
function Slant({ children, onPress, label, tone = BLUE }: { children: React.ReactNode; onPress?: () => void; label: string; tone?: string }) {
  const body = (
    <Plate tone={tone} minHeight={64} id="row" style={{ marginHorizontal: 0 }}>
      <View style={{ paddingLeft: 26, paddingRight: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>{children}</View>
    </Plate>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>{body}</Pressable> : <View accessible accessibilityLabel={label}>{body}</View>;
}

// Display only. The server decides when the toss happens, never this clock.
function useTossCountdown() {
  const calc = () => {
    const now = new Date();
    const toss = new Date(now); toss.setHours(19, 0, 0, 0);
    const ms = toss.getTime() - now.getTime();
    if (ms <= 0) return 'TOSS 19:00';
    const m = Math.ceil(ms / 60000);
    return m >= 60 ? `TOSS 19:00 · IN ${Math.floor(m / 60)}H ${m % 60}M` : `TOSS IN ${m} MIN`;
  };
  const [t, setT] = useState(calc);
  useEffect(() => { const id = setInterval(() => setT(calc()), 30000); return () => clearInterval(id); }, []);
  return t;
}

export default function HomeScreen() {
  const tossLabel = useTossCountdown();
  const ss = useSession();
  const { xi } = useXI();
  const opp = opponentOf(ss.round);
  const clubName = ss.clubName.trim();
  const strength = Math.round(xi.reduce((a, p) => a + p.r, 0) / Math.max(xi.length, 1));
  const round = Math.min(ss.round, 7);
  const next =
    !ss.league
      ? { label: 'JOIN STARTER LEAGUE', to: R.discover, act: () => session.joinLeague(), status: 'Free. 6 clubs, first match tonight. Other leagues are in the Leagues tab.' }
      : ss.phase === 'played'
      ? { label: 'VIEW RESULT', to: R.result, status: ss.lastWon ? 'You won. Collect your result.' : 'Match finished. See the result.' }
      : ss.phase === 'inMatch'
        ? { label: 'RETURN TO LIVE MATCH', to: R.live, status: 'Match in progress' }
        : ss.lineupSaved
          ? { label: 'ENTER MATCH LOBBY', to: R.lobby, status: 'Lineup saved. Ready for the toss.' }
          : { label: 'PREPARE FOR MATCH', to: R.lineup, status: 'Set your lineup and plan. Locks 18:45.' };
  const attention: { t: string; s: string; to: string; act?: () => void; kind: AlertKind }[] = [
    ...(!ss.league ? [{ t: 'Join the Starter league', s: 'Free. Needed to play matches.', to: R.discover, act: () => session.joinLeague(), kind: 'league' as const }] : []),
    ...(ss.phase === 'prep' && !ss.lineupSaved ? [{ t: 'Confirm playing XI', s: ss.league ? 'Lock your lineup for the next match.' : 'Pick your starting eleven.', to: R.lineup, kind: 'lineup' as const }] : []),
    ...ss.bids.slice(0, 2).map((b) => ({ t: 'Bid pending', s: `Your bid on ${b.name} closes with the auction.`, to: `/market/${b.id}`, kind: 'bid' as const })),
  ];

  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <AppHeader />
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Next match hero */}
        <View>
          <HeroBackdrop height={330} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 14, alignItems: 'center', gap: 2 }}>
            <Text style={{ color: color.text, fontSize: 12, fontWeight: '700', letterSpacing: 2.5, textTransform: 'uppercase' }}>{ss.league ? `Monsoon Cup · Round ${round}` : 'Season 1'}</Text>
            <Text style={{ color: color.text, fontSize: 56, lineHeight: 58, fontFamily: HEAD, textTransform: 'uppercase', textShadowColor: BLUE, textShadowRadius: 14 }}>{ss.league ? 'Next match' : 'Welcome'}</Text>
          </View>
          {ss.league ? (
            <View style={{ position: 'absolute', left: 10, right: 10, top: 96, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ alignItems: 'center', width: 96 }}><Crest name={clubName} size={80} /></View>
              <View style={{ alignItems: 'center', gap: 8 }}>
                <Text style={{ color: color.text, fontSize: 38, fontFamily: HEAD, textShadowColor: '#000', textShadowRadius: 8 }}>{abbr(clubName)} <Text style={{ color: BLUE, fontSize: 16 }}>vs</Text> {abbr(opp)}</Text>
                <View style={{ borderWidth: 1, borderColor: BLUE, backgroundColor: 'rgba(10,20,52,0.85)', paddingHorizontal: 14, paddingVertical: 4, transform: [{ skewX: '-12deg' }] }}><Text style={{ color: color.text, fontWeight: '800', fontSize: 13, letterSpacing: 1, transform: [{ skewX: '12deg' }] }}>{tossLabel}</Text></View>
              </View>
              <View style={{ alignItems: 'center', width: 96 }}><Crest name={opp} size={80} /></View>
            </View>
          ) : null}
          <HeroButton label={next.label} hint={next.status} a11yLabel={next.label.toLowerCase()} onPress={() => ('act' in next && next.act ? next.act() : go(next.to))} />
        </View>

        <View style={{ padding: 14, gap: 10 }}>
          <SectionTitle title="Needs your attention" />
          {attention.length ? attention.map((a, i) => <AlertCard key={a.t + a.s} id={`al${i}`} kind={a.kind} title={a.t} sub={a.s} onPress={() => (a.act ? a.act() : go(a.to))} />) : (
            <Slant label="Nothing needs your attention"><Text style={{ color: color.textMuted, fontSize: 14, fontWeight: '600', flex: 1 }}>All clear. Find players in the market.</Text></Slant>
          )}

          <SectionTitle title="Your leagues" tone={BLUE} />
          {ss.league ? (
            <>
              <LeagueCard id="lg1" title="Monsoon Cup" sub={`Round ${round} of 7`} stat={`${ss.won}W · ${ss.lost}L`} statSub="RECORD" progress={round / 7} label={`Monsoon Cup, round ${round} of 7, ${ss.won} won ${ss.lost} lost`} onPress={() => go(R.season)} />
              <LeagueCard id="lg2" title="Find a league" sub="Open to all" stat="Free" statSub="TO JOIN" label="Find another free league" onPress={() => go(R.discover)} />
            </>
          ) : (
            <>
              <LeagueCard id="lg1" title="Public league" sub="Open to all" stat="Free" statSub="TO JOIN" label="Find a free public league" onPress={() => go(R.discover)} />
              <LeagueCard id="lg2" title="Private league" sub="With friends" stat="Free" statSub="TO CREATE" label="Create a private league" onPress={() => go(R.createLeague)} />
            </>
          )}

          <SectionTitle title="Squad development" tone={BLUE} />
          <SquadStrengthCard value={strength} onPress={() => go(R.squad)} />
        </View>
      </ScrollView>
      <FirstTip id="home" title="Your match day hub" body="Join a league, set your lineup, then play. The big button always shows your next step." />
      <TabBar active="Home" />
    </View>
  );
}
