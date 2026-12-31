import { useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppHeader } from '@/components/ui/AppHeader';
import { PlayerEmblem, tierOf } from '@/components/ui/art';
import { HeroButton } from '@/components/ui/HeroButton';
import { Plate } from '@/components/ui/Plate';
import { TabBar } from '@/components/ui/primitives';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { apiConfigured } from '@/api/config';
import { ApiError } from '@/api/client';
import { useAuction, usePlaceBid, useClubSummary } from '@/api/hooks';
import { listings } from '@/features/mock/data';
import { formatInr, formatInrSpoken, minIncrementLakh } from '@/lib/money';
import { nextMax } from '@/lib/bids';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { session, useSession } from '@/lib/session';
import { screenBackground } from '@/theme/background';
import { color, font, ui } from '@/theme/tokens';

const num = { fontVariant: ['tabular-nums' as const] };
const clamp = (n: number) => Math.max(1, Math.min(99, Math.round(n)));

// Sample-only: ability breakdown and squad comparison are derived from the listing's BAT/BWL/FLD until the API provides them.
function abilities(bat = 60, bwl = 40, fld = 60, pot = 75) {
  return [
    ['Batting', clamp(bat)],
    ['Pace handling', clamp(bat - 3)],
    ['Power', clamp(bat + 2)],
    ['Spin handling', clamp(bat - 6)],
    ['Composure', clamp(pot - 9)],
    ['Fielding', clamp(fld)],
  ] as [string, number][];
}

function Clock({ c }: { c: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={9} fill="none" stroke={c} strokeWidth={2} /><Path d="M12 7v5l3.2 2" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" /></Svg>
  );
}

function newKey() {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return c?.randomUUID ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function BidSheet({ id = 'a1' }: { id?: string }) {
  const server = useAuction(id).data;
  const bid = usePlaceBid(id);
  const wallet = useClubSummary();
  const keyRef = useRef<string | null>(null);
  const sample = listings.find((l) => l.id === id) ?? listings[0];
  const lot = server ? { id: server.id, name: server.player.name, role: server.player.role, price: server.current_price_lakh } : sample;
  // Live: the server decides the minimum next bid. Sample mode uses the proposal table.
  const step = server ? Math.max(1, server.min_next_bid_lakh - server.current_price_lakh) : minIncrementLakh(lot.price);
  const MIN_BID = server ? server.min_next_bid_lakh : lot.price + step;
  const ss = useSession();
  const room = apiConfigured ? wallet.purse - wallet.reserved : ss.purse - ss.reserved;
  // The reference has no maximum input: a bid is placed at the minimum next bid (binding, private max = that amount).
  const prev = ss.bids.find((b) => b.id === lot.id)?.max;
  // A repeat bid never lowers an existing private maximum, and the old reservation counts towards what you can afford.
  const max = nextMax(MIN_BID, prev);
  const afford = room + (prev ?? 0) >= max; // room = purse - reserved (see canAfford)

  const outbid = prev !== undefined && !sample.leading;
  const leading = prev !== undefined && sample.leading;
  const st = leading ? { t: 'LEADING', c: color.action } : outbid ? { t: 'OUTBID', c: ui.danger } : { t: 'OPEN LOT', c: ui.cyan };
  const t = tierOf(sample.rating);
  const ab = abilities(sample.bat, sample.bwl, sample.fld, sample.pot);
  const rival = ab.slice(0, 4).map(([n, v], i) => [n, v, clamp(v + [-7, -8, -7, 6][i])] as [string, number, number]);
  const submit = () => {
    if (!apiConfigured) { session.placeBid({ id: lot.id, name: lot.name, role: lot.role, max }); go(R.myBids, true); return; }
    if (!keyRef.current || !keyRef.current.endsWith(`-${max}`)) keyRef.current = `bid-${newKey()}-${max}`; // a changed amount is a new request, so it gets a new key
    bid.mutate({ maxLakh: max, key: keyRef.current }, { onSuccess: () => { keyRef.current = null; go(R.myBids, true); }, onError: (e) => { if (e instanceof ApiError && !e.retryable) keyRef.current = null; } });
  };
  const disabled = !afford || bid.isPending || (apiConfigured && !server);
  const label = (s: string, c = ui.title) => <Text style={{ color: c, fontSize: 14, lineHeight: 18, fontFamily: font.regular }}>{s}</Text>;

  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <AppHeader />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 8, paddingTop: 10, paddingBottom: 16, gap: 12 }} showsVerticalScrollIndicator={false}>
        {/* Player hero: full-bleed portrait panel, name, role, OVR | POTENTIAL */}
        <Plate id="bh" minHeight={150}>
          <View style={{ flexDirection: 'row', minHeight: 150 }}>
            <View style={{ width: 128, margin: 3, backgroundColor: '#1B4F7C', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', borderRightWidth: 1, borderRightColor: ui.plateLine }}>
              {[8, 44, 80].map((x) => <View key={x} style={{ position: 'absolute', top: -20, left: x, width: 14, height: 220, backgroundColor: 'rgba(150,210,255,0.14)', transform: [{ skewX: '-20deg' }] }} />)}
              <PlayerEmblem name={lot.name} size={104} accent={t.c} />
            </View>
            <View style={{ flex: 1, paddingLeft: 14, paddingRight: 14, justifyContent: 'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: ui.title, fontSize: 38, lineHeight: 42, letterSpacing: 0.4, fontFamily: font.heading, textTransform: 'uppercase' }}>{lot.name}</Text>
              <Text style={{ color: ui.cyanText, fontSize: 18, lineHeight: 24, fontFamily: font.semibold }}>{lot.role} · {sample.age} years</Text>
              <View style={{ height: 1, backgroundColor: ui.divider, marginVertical: 10 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ color: ui.title, fontSize: 16, fontFamily: font.heading }}>OVR <Text style={[{ fontSize: 30 }, num]}>{sample.rating}</Text></Text>
                <View style={{ width: 1, height: 26, backgroundColor: ui.divider }} />
                <Text style={{ color: ui.title, fontSize: 16, fontFamily: font.heading }}>POTENTIAL <Text style={[{ color: ui.cyan, fontSize: 30 }, num]}>{sample.pot ?? '–'}</Text></Text>
              </View>
            </View>
          </View>
        </Plate>

        {/* Auction status */}
        <Plate id="bs" minHeight={150} tone={st.c}>
          <View style={{ padding: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: st.c, fontSize: 28, lineHeight: 32, letterSpacing: 0.4, fontFamily: font.heading }}>{st.t}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {sample.bidders ? <><Text style={[{ color: ui.title, fontSize: 16, fontFamily: font.semibold }, num]}>{sample.bidders} bidders</Text><View style={{ width: 1, height: 22, backgroundColor: ui.divider }} /></> : null}
                <Clock c={ui.title} />
                <Text style={[{ color: ui.title, fontSize: 16, fontFamily: font.semibold }, num]}>{sample.ends} left</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 16 }}>
              <View style={{ flex: 1 }}>
                {label('Current price')}
                <Text accessibilityLabel={`Current price ${formatInrSpoken(lot.price)}`} style={[{ color: ui.cyan, fontSize: 40, lineHeight: 46, letterSpacing: 0.4, fontFamily: font.heading }, num]}>{formatInr(lot.price)}</Text>
              </View>
              <View style={{ width: 1, backgroundColor: ui.divider }} />
              <View style={{ flex: 1 }}>
                {label('Your previous max')}
                <Text style={[{ color: ui.title, fontSize: 40, lineHeight: 46, letterSpacing: 0.4, fontFamily: font.heading }, num]}>{prev !== undefined ? formatInr(prev) : '—'}</Text>
              </View>
            </View>
            <Text style={{ color: ui.cyanText, fontSize: 14, fontStyle: 'italic', fontFamily: font.regular }}>No purse reserved for this player</Text>
            <Text style={{ color: ui.cyanText, fontSize: 13, fontFamily: font.regular }}>Highest bid wins when the 24 hours end. A bid in the last 5 minutes restarts a 5 minute clock.</Text>
          </View>
        </Plate>
        {afford ? null : <Text accessibilityRole="alert" style={{ color: ui.danger, fontSize: 13, fontFamily: font.semibold }}>Your free purse is {formatInr(room)}. Win a match to earn more.</Text>}
        {bid.isError ? <Text accessibilityRole="alert" style={{ color: ui.danger, fontSize: 13, fontFamily: font.semibold }}>{bid.error instanceof ApiError ? bid.error.message : 'Could not place the bid.'}</Text> : null}

        {/* Squad suitability (sample comparison) */}
        <SectionTitle title="SQUAD SUITABILITY" tone={ui.cyan} />
        <Plate id="bq" minHeight={200}>
          <View style={{ padding: 12, gap: 6 }}>
            <Text style={{ color: ui.title, fontSize: 18, fontFamily: font.semibold }}>2 {lot.role.toLowerCase()}s in your squad · 3 free slots</Text>
            <Text style={{ color: ui.cyanText, fontSize: 13, fontStyle: 'italic', fontFamily: font.regular }}>vs Dev Rao · highest batting among your openers (sample)</Text>
            <View style={{ flexDirection: 'row', backgroundColor: 'rgba(76,194,255,0.10)', paddingVertical: 6, paddingHorizontal: 8, marginTop: 4 }}>
              {['Attribute', lot.name.split(' ')[0], 'Dev Rao', 'Δ'].map((h, i) => (
                <Text key={h} numberOfLines={1} style={{ flex: i === 0 ? 1.6 : 1, textAlign: i === 0 ? 'left' : 'center', color: ui.title, fontSize: 15, fontFamily: font.semibold }}>{h}</Text>
              ))}
            </View>
            {rival.map(([n, v, r]) => {
              const d = v - r;
              return (
                <View key={n} style={{ flexDirection: 'row', paddingVertical: 5, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(89,193,244,0.18)' }}>
                  <Text style={{ flex: 1.6, color: ui.title, fontSize: 16, fontFamily: font.regular }}>{n}</Text>
                  <Text style={[{ flex: 1, textAlign: 'center', color: ui.title, fontSize: 16, fontFamily: font.regular }, num]}>{v}</Text>
                  <Text style={[{ flex: 1, textAlign: 'center', color: ui.title, fontSize: 16, fontFamily: font.regular }, num]}>{r}</Text>
                  <Text style={[{ flex: 1, textAlign: 'center', color: d >= 0 ? color.action : '#FFB020', fontSize: 16, fontFamily: font.bold }, num]} accessibilityLabel={`${d >= 0 ? 'plus' : 'minus'} ${Math.abs(d)}`}>{d >= 0 ? '+' : '−'}{Math.abs(d)}</Text>
                </View>
              );
            })}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
              <Text style={{ flex: 1, color: ui.cyanText, fontSize: 13, fontStyle: 'italic', fontFamily: font.regular }}>Stronger batting; lower composure.</Text>
              <View style={{ width: 1, height: 18, backgroundColor: ui.divider, marginHorizontal: 12 }} />
              <View accessible accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel="Compare with squad, not available yet"><Text style={{ color: ui.cyan, fontSize: 14, fontFamily: font.semibold }}>Compare with squad ›</Text></View>
            </View>
          </View>
        </Plate>

        {/* Player abilities (sample breakdown) */}
        <SectionTitle title="PLAYER ABILITIES" tone={ui.cyan} right={<Text style={{ color: ui.cyanText, fontSize: 14, fontFamily: font.regular }}>0–99 scale</Text>} />
        <Plate id="ba" minHeight={250}>
          <View style={{ padding: 14, gap: 11 }}>
            {ab.map(([n, v]) => (
              <View key={n} accessible accessibilityLabel={`${n} ${v} out of 99`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ width: 118, color: ui.title, fontSize: 16, fontFamily: font.regular }}>{n}</Text>
                <View style={{ flex: 1, height: 9, backgroundColor: 'rgba(120,170,210,0.18)' }}>
                  <View style={{ width: `${v}%`, height: 9, backgroundColor: ui.cyan }} />
                </View>
                <Text style={[{ width: 28, textAlign: 'right', color: ui.title, fontSize: 17, fontFamily: font.semibold }, num]}>{v}</Text>
              </View>
            ))}
            <View accessible accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel="All attributes, 8, not available yet" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, paddingHorizontal: 14, marginTop: 2, backgroundColor: 'rgba(12,42,69,0.9)', borderWidth: 1, borderColor: ui.plateLine, transform: [{ skewX: '-12deg' }] }}>
              <Text style={{ color: ui.title, fontSize: 17, fontFamily: font.semibold, transform: [{ skewX: '12deg' }] }}>All attributes (8)</Text>
              <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M5 9l7 7 7-7" fill="none" stroke={ui.title} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></Svg>
            </View>
          </View>
        </Plate>
      </ScrollView>

      {/* Sticky action bar: minimum next bid + action */}
      <View style={{ paddingHorizontal: 8, paddingBottom: 8, paddingTop: 4 }}>
        <Plate id="bb" minHeight={76}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 14 }}>
            <View>
              {label('Minimum next bid')}
              <Text style={[{ color: ui.cyan, fontSize: 30, lineHeight: 34, fontFamily: font.heading }, num]}>{formatInr(MIN_BID)}</Text>
            </View>
            <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: ui.divider }} />
            <HeroButton inline disabled={disabled} onPress={submit} label={bid.isPending ? 'PLACING…' : prev !== undefined ? 'RAISE BID' : 'PLACE BID'} a11yLabel={`${bid.isPending ? 'Placing bid' : prev !== undefined ? 'Raise bid' : 'Place binding bid'} at ${formatInrSpoken(max)}`} />
          </View>
        </Plate>
      </View>
      <TabBar active="Market" />
    </View>
  );
}
