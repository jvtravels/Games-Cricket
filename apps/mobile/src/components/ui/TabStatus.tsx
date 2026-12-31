import { Pressable, ScrollView, Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Glyph } from '@/components/ui/icons';
import { Plate } from '@/components/ui/Plate';
import { TabBar } from '@/components/ui/primitives';
import { screenBackground } from '@/theme/background';
import { font, ui } from '@/theme/tokens';

export type TabName = 'Home' | 'Market' | 'Squad' | 'Leagues' | 'Club';
export type TabStatusKind = 'loading' | 'error' | 'offline' | 'empty';

// Design of the four non-happy states every tab needs. Static (no animation), so it respects reduced motion.
// Wire to each tab's data hook (isLoading / isError / offline / empty) once the API is connected; until then the canvas shows them.
const COPY: Record<TabName, { what: string; empty: [string, string, string]; cached: string[] }> = {
  Home: { what: 'your club', empty: ['No fixture yet', 'Your next match appears once the season starts.', 'Open Leagues'], cached: ['Next match: Harbour Kings vs Summit Royals', 'Monsoon Cup, round 3 of 7', 'Squad strength 67'] },
  Market: { what: 'auction lots', empty: ['No lots match', 'Try a different role or clear your search.', 'Reset filters'], cached: ['Arjun Veldt, opening bat, ₹8.5 Cr', 'Eli Marchetti, keeper-bat, ₹1.4 Cr', 'Tomas Okafor, pace bowler, ₹3.2 Cr'] },
  Squad: { what: 'your squad', empty: ['No players yet', 'Sign players at auction to build your squad.', 'Go to Auction'], cached: ['Leo Banerjee, batter, 70', 'Omari Fenwick, batter, 69', 'Felix Oyelaran, pace bowler, 76'] },
  Leagues: { what: 'your leagues', empty: ['No leagues yet', 'Join the free Starter league to start playing.', 'Join Starter league'], cached: ['Monsoon Cup, 2nd of 10', 'Round 3 of 7', 'Private league: Friends XI'] },
  Club: { what: 'your club', empty: ['Nothing here yet', 'Your history fills in after your first match.', 'Back to Home'], cached: ['Harbour Kings, Port Meridian', 'Won 1, lost 1', 'Coins 250'] },
};

function Bar({ w, h }: { w: number | `${number}%`; h: number }) {
  return <View style={{ width: w, height: h, borderRadius: 3, backgroundColor: 'rgba(120,170,210,0.16)' }} />;
}

function Cta({ label }: { label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={{ alignSelf: 'center', minHeight: 44, minWidth: 140, paddingHorizontal: 22, marginTop: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: ui.cta, transform: [{ skewX: '-12deg' }] }}>
      <Text style={{ color: ui.onCta, fontFamily: font.heading, fontSize: 18, transform: [{ skewX: '12deg' }] }}>{label.toUpperCase()}</Text>
    </Pressable>
  );
}

function Notice({ icon, tone, title, body, action }: { icon: 'alert' | 'info' | 'cloudOff'; tone: string; title: string; body: string; action?: string }) {
  return (
    <Plate minHeight={0} tone={tone} style={{ paddingVertical: 22, paddingHorizontal: 26, gap: 8, alignItems: 'center' }}>
      <View accessibilityRole={icon === 'alert' ? 'alert' : undefined} style={{ alignItems: 'center', gap: 8 }}>
        <Glyph name={icon} color={tone} size={32} />
        <Text style={{ color: ui.title, fontFamily: font.heading, fontSize: 22, textAlign: 'center' }}>{title}</Text>
        <Text style={{ color: ui.cyanText, fontFamily: font.regular, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{body}</Text>
      </View>
      {action ? <Cta label={action} /> : null}
    </Plate>
  );
}

export function TabStatus({ tab, status }: { tab: TabName; status: TabStatusKind }) {
  const c = COPY[tab];
  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <AppHeader />
      {status === 'offline' ? (
        <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: 'rgba(255,200,60,0.12)', borderBottomWidth: 1, borderBottomColor: ui.cta }}>
          <Glyph name="cloudOff" color={ui.cta} size={20} />
          <Text style={{ flex: 1, color: ui.title, fontFamily: font.semibold, fontSize: 13.5, lineHeight: 18 }}>You are offline. Showing saved {c.what}. Bids and lineup changes wait until you reconnect.</Text>
        </View>
      ) : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 10, paddingTop: 12, gap: 12 }} showsVerticalScrollIndicator={false}>
        {status === 'loading' ? [0, 1, 2, 3].map((i) => (
          <Plate key={i} id={`sk${i}`} minHeight={92} style={{ paddingVertical: 14, paddingLeft: 24, paddingRight: 16, gap: 9 }}>
            <View accessibilityLabel={`Loading ${c.what}`}><Bar w="60%" h={16} /></View>
            <Bar w="40%" h={11} />
            <Bar w="85%" h={22} />
          </Plate>
        )) : null}
        {status === 'error' ? <Notice icon="alert" tone={ui.danger} title={`Could not load ${c.what}`} body="Check your connection. Your club, squad and bids are safe." action="Try again" /> : null}
        {status === 'empty' ? <Notice icon="info" tone={ui.cyan} title={c.empty[0]} body={c.empty[1]} action={c.empty[2]} /> : null}
        {status === 'offline' ? c.cached.map((t, i) => (
          <Plate key={t} id={`of${i}`} minHeight={72} style={{ paddingVertical: 14, paddingLeft: 24, paddingRight: 16, gap: 4, opacity: 0.75 }}>
            <Text style={{ color: ui.title, fontFamily: font.bold, fontSize: 16 }}>{t}</Text>
            <Text style={{ color: ui.cyanText, fontFamily: font.regular, fontSize: 12.5 }}>Saved 12 min ago · read only</Text>
          </Plate>
        )) : null}
      </ScrollView>
      <TabBar active={tab} />
    </View>
  );
}
