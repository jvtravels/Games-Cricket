import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppHeader } from '@/components/ui/AppHeader';
import { Para } from '@/components/ui/Para';
import { FirstTip } from '@/components/ui/FirstTip';
import { TabBar } from '@/components/ui/primitives';
import { TabStrip } from '@/components/ui/TabStrip';
import { AuctionRow } from '@/features/market/AuctionRow';
import { useQueryClient } from '@tanstack/react-query';
import { useListings } from '@/api/hooks';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { useSession } from '@/lib/session';
import { screenBackground } from '@/theme/background';
import { font, ui } from '@/theme/tokens';

const ROLES = [
  { label: 'All roles', re: null },
  { label: 'Batters', re: /bat/i },
  { label: 'Bowlers', re: /bowl|spin/i },
  { label: 'Keepers', re: /keep/i },
] as const;
const SORTS = ['Ending soon', 'Price: high', 'Rating'] as const;

// "1h 12m", "22h", "3d", "12m 24s" -> seconds, for sorting only (display text comes from the server).
function secs(t: string) {
  const g = (u: string) => Number(new RegExp(`(\\d+)${u}`).exec(t)?.[1] ?? 0);
  return g('d') * 86400 + g('h') * 3600 + g('m') * 60 + g('s');
}

function Chevron() {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M5 9l7 7 7-7" fill="none" stroke={ui.title} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></Svg>
  );
}

function Dropdown({ label, onPress, id }: { label: string; onPress: () => void; id: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}. Tap to change`} style={{ flex: 1 }}>
      <Para height={40} slant={9} id={id}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 14, paddingRight: 12 }}>
          <Text numberOfLines={1} style={{ color: ui.title, fontSize: 13.5, fontFamily: font.semibold }}>{label}</Text>
          <Chevron />
        </View>
      </Para>
    </Pressable>
  );
}

// Static placeholder card (no animation, so it respects reduced motion).
function Skeleton() {
  const bar = (w: number | `${number}%`, h: number) => <View style={{ width: w, height: h, borderRadius: 3, backgroundColor: 'rgba(120,170,210,0.16)' }} />;
  return (
    <Para height={108} slant={0} id="skl">
      <View style={{ flexDirection: 'row', paddingLeft: 12, paddingRight: 12, gap: 12 }}>
        <View style={{ width: 62, height: 84, borderRadius: 4, backgroundColor: 'rgba(120,170,210,0.12)' }} />
        <View style={{ flex: 1, gap: 8, justifyContent: 'center' }}>{bar('70%', 16)}{bar('45%', 11)}{bar('55%', 11)}{bar('90%', 24)}</View>
        <View style={{ width: 110, gap: 8, justifyContent: 'center' }}>{bar('60%', 10)}{bar('90%', 22)}{bar('70%', 10)}{bar('100%', 28)}</View>
      </View>
    </Para>
  );
}

function Notice({ title, body, action, onAction, tone = ui.cyan }: { title: string; body: string; action?: string; onAction?: () => void; tone?: string }) {
  return (
    <Para height={action ? 150 : 110} slant={14} id={`nt${title.length}`}>
      <View style={{ alignItems: 'center', paddingHorizontal: 28, gap: 6 }} accessibilityRole={tone === ui.danger ? 'alert' : undefined}>
        <Svg width={30} height={30} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={9} fill="none" stroke={tone} strokeWidth={2} /><Path d={tone === ui.danger ? 'M12 7v6M12 16.2v.3' : 'M8 12h8'} stroke={tone} strokeWidth={2.4} strokeLinecap="round" /></Svg>
        <Text style={{ color: ui.title, fontSize: 20, lineHeight: 23, fontFamily: font.heading }}>{title}</Text>
        <Text style={{ color: ui.cyanText, fontSize: 13, lineHeight: 18, fontFamily: font.regular, textAlign: 'center' }}>{body}</Text>
        {action ? (
          <Pressable onPress={onAction} accessibilityRole="button" accessibilityLabel={action} style={{ minHeight: 36, minWidth: 120, paddingHorizontal: 18, marginTop: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: ui.cta, transform: [{ skewX: '-12deg' }] }}>
            <Text style={{ color: ui.onCta, fontSize: 16, fontFamily: font.heading, transform: [{ skewX: '12deg' }] }}>{action.toUpperCase()}</Text>
          </Pressable>
        ) : null}
      </View>
    </Para>
  );
}

export default function MarketScreen() {
  const qc = useQueryClient();
  const ss = useSession();
  const { items, loading, error } = useListings();
  const [tab, setTab] = useState<'all' | 'watch'>('all');
  const [q, setQ] = useState('');
  const [role, setRole] = useState(0);
  const [sort, setSort] = useState(0);
  const [watch, setWatch] = useState<Record<string, boolean>>({});

  const re = ROLES[role].re;
  const shown = items
    .filter((l) => (tab === 'all' || watch[l.id]) && (!re || re.test(l.role)) && l.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === 0 ? secs(a.ends) - secs(b.ends) : sort === 1 ? b.price - a.price : b.rating - a.rating));

  const tabs: { k: string; label: string; on: boolean; press: () => void }[] = [
    { k: 'all', label: 'All Players', on: tab === 'all', press: () => setTab('all') },
    { k: 'bids', label: `My Bids${ss.bids.length ? ` (${ss.bids.length})` : ''}`, on: false, press: () => go(R.myBids) },
    { k: 'watch', label: 'Watchlist', on: tab === 'watch', press: () => setTab('watch') },
    { k: 'list', label: 'My Listings', on: false, press: () => go(R.myListings) },
  ];

  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <AppHeader />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 8, paddingTop: 10, paddingBottom: 20, gap: 12 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <TabStrip items={tabs.map((t) => ({ key: t.k, label: t.label, active: t.on, onPress: t.press }))} />

        {/* Search + reset */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Para height={46} slant={14} id="srch" style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 16, gap: 12 }}>
              <Svg width={22} height={22} viewBox="0 0 24 24"><Circle cx={10.5} cy={10.5} r={6.5} fill="none" stroke={ui.title} strokeWidth={2.2} /><Path d="M15.5 15.5L21 21" stroke={ui.title} strokeWidth={2.2} strokeLinecap="round" /></Svg>
              <TextInput value={q} onChangeText={setQ} placeholder="Search players" placeholderTextColor="#9FB3C4" accessibilityLabel="Search players" autoCorrect={false} style={{ flex: 1, color: ui.title, fontSize: 16, fontFamily: font.regular, minHeight: 44, paddingVertical: 0 }} />
            </View>
          </Para>
          <Pressable onPress={() => { setQ(''); setRole(0); setSort(0); }} accessibilityRole="button" accessibilityLabel="Reset search and filters" style={{ width: 58 }}>
            <Para height={46} slant={10} id="rst">
              <View style={{ alignItems: 'center' }}>
                <Svg width={24} height={24} viewBox="0 0 24 24">
                  <Path d="M3 7h10M17 7h4M3 17h4M11 17h10M3 12h18" stroke={ui.title} strokeWidth={2} strokeLinecap="round" />
                  <Circle cx={15} cy={7} r={2.2} fill={ui.plateMid} stroke={ui.title} strokeWidth={2} />
                  <Circle cx={9} cy={17} r={2.2} fill={ui.plateMid} stroke={ui.title} strokeWidth={2} />
                </Svg>
              </View>
            </Para>
          </Pressable>
        </View>

        {/* Filters + compare (compare is visual only until the feature exists) */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 }}>
          <Dropdown id="dd1" label={ROLES[role].label} onPress={() => setRole((role + 1) % ROLES.length)} />
          <Dropdown id="dd2" label={SORTS[sort]} onPress={() => setSort((sort + 1) % SORTS.length)} />
          <View style={{ width: 1, height: 26, backgroundColor: ui.divider }} />
          <View accessible accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel="Compare players, not available yet" style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M5 20V12M12 20V4M19 20V9" stroke={ui.title} strokeWidth={4} strokeLinecap="butt" /></Svg>
            <Text style={{ color: ui.title, fontSize: 13.5, fontFamily: font.semibold }}>Compare</Text>
          </View>
        </View>


        {loading ? [0, 1, 2].map((i) => <Skeleton key={i} />) : null}
        {error ? <Notice tone={ui.danger} title="Could not load lots" body="Check your connection. Your club and bids are safe." action="Try again" onAction={() => void qc.invalidateQueries({ queryKey: ['auctions'] })} /> : null}
        {!loading && !error && shown.length === 0 ? (
          tab === 'watch'
            ? <Notice title="Watchlist is empty" body="Tap the bookmark on any player to keep an eye on their auction." />
            : <Notice title="No lots match" body="Try a different role or clear your search." action="Reset filters" onAction={() => { setQ(''); setRole(0); setSort(0); }} />
        ) : null}
        {shown.map((l) => (
          <AuctionRow
            key={l.id}
            l={l}
            myMax={ss.bids.find((b) => b.id === l.id)?.max}
            watched={!!watch[l.id]}
            onWatch={() => setWatch((w) => ({ ...w, [l.id]: !w[l.id] }))}
            onOpen={() => go(`/market/${l.id}`)}
            onBid={() => go(`/market/${l.id}/bid`)}
          />
        ))}
      </ScrollView>
      <FirstTip id="market" title="Bid with a private maximum" body="Set the most you will pay. That amount is held from your purse until the lot closes, then released if you lose." />
      <TabBar active="Market" />
    </View>
  );
}
