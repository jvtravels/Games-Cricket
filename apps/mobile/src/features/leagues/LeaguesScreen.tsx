import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useState } from 'react';
import Svg, { Path, Polygon } from 'react-native-svg';

import { apiConfigured } from '@/api/config';
import { useMyLeagues } from '@/api/hooks';
import { AppHeader } from '@/components/ui/AppHeader';
import { Crest, Glyph } from '@/components/ui/icons';
import { Para } from '@/components/ui/Para';
import { Plate } from '@/components/ui/Plate';
import { FirstTip } from '@/components/ui/FirstTip';
import { TabBar } from '@/components/ui/primitives';
import { TabStrip } from '@/components/ui/TabStrip';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { session, useSession } from '@/lib/session';
import { screenBackground } from '@/theme/background';
import { font, ui } from '@/theme/tokens';

const num = { fontVariant: ['tabular-nums' as const] };
const GREEN = '#8FB0FF';

type Stat = { label: string; value: string; accent?: boolean; sub?: string };
type LeagueCardData = {
  id: string; href: string; name: string; status: string; meta: string; badge: string; badgeColor: string; locked?: boolean;
  stats?: Stat[]; progress?: number; segments?: { done: number; total: number }; foot?: string;
};

function Chevron() {
  return <Svg width={14} height={22} viewBox="0 0 10 16"><Path d="M1.5 1.5 L8 8 L1.5 14.5" fill="none" stroke={ui.title} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

function Tabs() {
  return (
    <TabStrip
      items={[
        { key: 'mine', label: 'My Leagues', active: true, onPress: () => {} },
        { key: 'discover', label: 'Discover', onPress: () => go(R.discover) },
        { key: 'history', label: 'History', onPress: () => go(R.clubHistory) },
      ]}
    />
  );
}

function SectionBar({ label, count, tone }: { label: string; count: number; tone: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
      <Svg width={22} height={14} viewBox="0 0 22 14"><Polygon points="6,0 12,0 6,14 0,14" fill={tone} /><Polygon points="16,0 22,0 16,14 10,14" fill={tone} /></Svg>
      <Text style={{ color: ui.title, fontSize: 20, letterSpacing: 0.3, fontFamily: font.heading, textTransform: 'uppercase' }}>{`${label} (${count})`}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: ui.plateLine }} />
    </View>
  );
}

function StatRow({ stats }: { stats: Stat[] }) {
  return (
    <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: ui.plateLine, paddingTop: 10 }}>
      {stats.map((x, k) => (
        <View key={x.label} style={{ flex: 1, alignItems: 'center', borderLeftWidth: k ? 1 : 0, borderLeftColor: ui.plateLine }}>
          <Text style={{ color: ui.title, fontSize: 12, letterSpacing: 0.6, fontFamily: font.bold, textTransform: 'uppercase' }}>{x.label}</Text>
          <Text style={[{ color: x.accent ? ui.cyan : ui.title, fontSize: 28, lineHeight: 32, fontFamily: font.display }, num]}>
            {x.value}{x.sub ? <Text style={{ color: ui.cyanText, fontSize: 15, fontFamily: font.semibold }}>{` ${x.sub}`}</Text> : null}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Bar({ progress }: { progress: number }) {
  return (
    <View style={{ height: 14, borderWidth: 1, borderColor: ui.plateLine, backgroundColor: 'rgba(9,33,58,0.9)', transform: [{ skewX: '-20deg' }] }}>
      <View style={{ width: `${Math.round(progress * 100)}%`, height: '100%', backgroundColor: ui.cyan }} />
    </View>
  );
}

function Segments({ done, total }: { done: number; total: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 14, borderWidth: 1, borderColor: ui.plateLine, backgroundColor: i < done ? ui.cyan : 'rgba(9,33,58,0.9)', transform: [{ skewX: '-20deg' }] }} />
      ))}
    </View>
  );
}

// One joined league. Tapping opens the league detail (standings, fixtures, bracket).
function LeagueCard({ l }: { l: LeagueCardData }) {
  return (
    <Pressable onPress={() => go(l.href)} accessibilityRole="button" accessibilityLabel={`${l.name}, ${l.badge.toLowerCase()}. ${l.meta}. Open league`} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.995 : 1 }] })}>
      <Plate id={`lg${l.id}`} minHeight={120} tone={l.badgeColor}>
        <View style={{ padding: 14, paddingLeft: 18, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Crest name={l.name} size={72} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={2} style={{ color: ui.title, fontSize: 28, lineHeight: 30, letterSpacing: 0.3, fontFamily: font.display, textTransform: 'uppercase' }}>{l.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                {l.locked ? <Glyph name="shield" color={ui.cyanText} size={14} /> : null}
                <Text numberOfLines={1} style={{ color: ui.cyanText, fontSize: 15, lineHeight: 20, fontFamily: font.regular }}>{l.meta}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: l.badgeColor }} />
                <Text style={{ color: l.badgeColor, fontSize: 14, letterSpacing: 0.5, fontFamily: font.bold }}>{l.badge}</Text>
              </View>
            </View>
            <Chevron />
          </View>
          {l.stats ? <StatRow stats={l.stats} /> : null}
          {l.progress !== undefined ? <Bar progress={l.progress} /> : null}
          {l.segments ? (
            <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: ui.plateLine, paddingTop: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: ui.title, fontSize: 13, letterSpacing: 0.6, fontFamily: font.bold }}>TEAMS JOINED</Text>
                <Text style={[{ color: ui.title, fontSize: 22, lineHeight: 24, fontFamily: font.display }, num]}>{`${l.segments.done}/${l.segments.total}`}</Text>
              </View>
              <Segments done={l.segments.done} total={l.segments.total} />
            </View>
          ) : null}
          {l.foot ? <Text style={{ color: ui.title, fontSize: 14, lineHeight: 18, fontFamily: font.regular }}>{l.foot}</Text> : null}
        </View>
      </Plate>
    </Pressable>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <Plate id="lgn" minHeight={110}>
      <View style={{ padding: 18, gap: 4, alignItems: 'center' }}>
        <Text style={{ color: ui.title, fontSize: 22, fontFamily: font.heading }}>{title}</Text>
        <Text style={{ color: ui.cyanText, fontSize: 14, lineHeight: 19, fontFamily: font.regular, textAlign: 'center' }}>{body}</Text>
      </View>
    </Plate>
  );
}

export default function LeaguesScreen({ empty = false }: { empty?: boolean } = {}) {
  const mine = useMyLeagues();
  const ss = useSession();
  const [query, setQuery] = useState('');

  // Live: the player's leagues from the server. Sample: two prototype rooms until the API is connected.
  const live = apiConfigured;
  const cards: LeagueCardData[] = empty || (!live && !ss.league) ? [] : live
    ? (mine.data ?? []).map((x) => {
        const recruiting = x.status === 'recruiting';
        return {
          id: x.id, href: `/seasons/${x.id}`, name: x.league_name, status: x.status,
          meta: `${x.capacity} teams · Season ${x.number} · ${x.visibility === 'public' ? 'Public' : 'Private'}`, locked: x.visibility !== 'public',
          badge: recruiting ? 'RECRUITING' : x.status === 'playoffs' ? 'PLAYOFFS' : x.status === 'active' ? 'REGULAR SEASON' : x.status.toUpperCase(),
          badgeColor: recruiting ? ui.cta : x.status === 'active' ? GREEN : ui.cyan,
          ...(recruiting
            ? { segments: { done: x.member_count, total: x.capacity }, foot: `Starts when ${x.seats_left} more ${x.seats_left === 1 ? 'team joins' : 'teams join'}.` }
            : { foot: x.i_am_commissioner ? 'You are the commissioner' : `Commissioner ${x.commissioner_name}` }),
        };
      })
    : [
        { id: 'premier', href: ss.round > 9 ? R.seasonResult : R.season, name: 'Premier Championship', status: ss.round > 9 ? 'complete' : 'active', meta: '10 teams · T20', badge: ss.round > 9 ? 'SEASON COMPLETE' : 'REGULAR SEASON', badgeColor: ss.round > 9 ? ui.cyan : GREEN,
          stats: [{ label: ss.round > 9 ? 'Final position' : 'Position', value: '2nd', sub: '/ 10', accent: true }, { label: 'Points', value: '10' }, { label: 'Your matches', value: `${Math.min(ss.round, 9)}/9` }], progress: ss.round > 9 ? 1 : 0.62 },
        { id: 'weekend', href: R.invite, name: 'Weekend League', status: 'recruiting', meta: 'Private · 2 matches/week', locked: true, badge: 'RECRUITING', badgeColor: ui.cta,
          segments: { done: 6, total: 8 }, foot: 'Starts when 2 more teams join.' },
      ];

  const q = query.trim().toLowerCase();
  const shown = cards.filter((c) => !q || c.name.toLowerCase().includes(q));
  const active = shown.filter((c) => c.status !== 'recruiting');
  const recruiting = shown.filter((c) => c.status === 'recruiting');

  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <AppHeader />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12, paddingTop: 6, paddingBottom: 20, gap: 14 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Tabs />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={() => go(R.createLeague)} accessibilityRole="button" accessibilityLabel="Create a league" style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: ui.cta, borderWidth: 1, borderColor: ui.ctaDeep, transform: [{ skewX: '-12deg' }] }}>
            <Text style={{ color: ui.onCta, fontSize: 19, letterSpacing: 0.3, fontFamily: font.heading, transform: [{ skewX: '12deg' }] }}>+ CREATE LEAGUE</Text>
          </Pressable>
          <Pressable onPress={() => go(R.discover)} accessibilityRole="button" accessibilityLabel="Join with code" style={{ flex: 1 }}>
            <Para id="jwc" height={56} slant={12}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Text style={{ color: ui.title, fontSize: 19, letterSpacing: 0.3, fontFamily: font.heading }}>JOIN WITH CODE</Text>
              </View>
            </Para>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Para id="srch" height={44} slant={10} style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 8 }}>
              <Glyph name="search" color={ui.title} size={20} />
              <TextInput value={query} onChangeText={setQuery} placeholder="Search leagues" placeholderTextColor="#8FA6BD" accessibilityLabel="Search leagues" style={{ flex: 1, color: ui.title, fontSize: 16, fontFamily: font.regular, padding: 0 }} />
            </View>
          </Para>
          <Pressable accessibilityRole="button" accessibilityLabel="Sort leagues" style={{ width: 96 }}>
            <Para id="sort" height={44} slant={10}>
              <Text style={{ color: ui.title, fontSize: 16, textAlign: 'center', fontFamily: font.semibold }}>Sort</Text>
            </Para>
          </Pressable>
        </View>

        {live && mine.isLoading ? <Notice title="Loading your leagues…" body="One moment." /> : null}
        {live && mine.isError ? <Notice title="Could not load your leagues" body="Check your connection and try again soon. Your club is safe." /> : null}
        {!(live && (mine.isLoading || mine.isError)) && cards.length === 0 ? <Notice title="NO LEAGUE YET" body="Join a free public league to start playing matches, or create a private one and invite your friends." /> : null}
        {!live && !ss.league ? (
          <Pressable onPress={() => session.joinLeague()} accessibilityRole="button" accessibilityLabel="Join the free Starter league" style={{ height: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: ui.cta, transform: [{ skewX: '-12deg' }] }}>
            <Text style={{ color: ui.onCta, fontSize: 19, fontFamily: font.heading, transform: [{ skewX: '12deg' }] }}>JOIN STARTER LEAGUE</Text>
          </Pressable>
        ) : null}

        {active.length ? <SectionBar label="Active leagues" count={active.length} tone={ui.cyan} /> : null}
        {active.map((l) => <LeagueCard key={l.id} l={l} />)}
        {recruiting.length ? <SectionBar label="Recruiting leagues" count={recruiting.length} tone={ui.cta} /> : null}
        {recruiting.map((l) => <LeagueCard key={l.id} l={l} />)}
      </ScrollView>
      <FirstTip id="leagues" title="Play with others" body="Join the free Starter league, a public league, or start a private one with friends. Entry is always free." />
      <TabBar active="Leagues" />
    </View>
  );
}
