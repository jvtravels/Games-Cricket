import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { ClipPath, Circle, Defs, G, Line, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { AppHeader } from '@/components/ui/AppHeader';
import { PlayerEmblem, tierOf } from '@/components/ui/art';
import { Para } from '@/components/ui/Para';
import { Plate, plateShape } from '@/components/ui/Plate';
import { FirstTip } from '@/components/ui/FirstTip';
import { TabBar } from '@/components/ui/primitives';
import { TabStrip } from '@/components/ui/TabStrip';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { useSession } from '@/lib/session';
import { STARTER_POOL } from '@/lib/starterDraft';
import { useXI } from '@/lib/xi';
import { screenBackground } from '@/theme/background';
import { color, font, ui } from '@/theme/tokens';

const PW = 78;
const num = { fontVariant: ['tabular-nums' as const] };
type Status = 'STARTER' | 'RESERVE' | 'UNSELECTED';
type Row = { id: string; name: string; role: string; age: number; ovr: number; pot: number; bat: number; bwl: number; fld: number; status: Status };
const STATUS_C: Record<Status, string> = { STARTER: color.action, RESERVE: ui.cyan, UNSELECTED: '#8794A8' };
const ROLE_FILTERS = [
  { label: 'All roles', re: null },
  { label: 'Batters', re: /^(opening )?bat/i },
  { label: 'Keepers', re: /keep/i },
  { label: 'All-rounders', re: /all/i },
  { label: 'Bowlers', re: /bowl|spin|pace/i },
] as const;

// Deterministic sample attributes until the roster API supplies real ones.
const seed = (s: string, m: number) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % m;
function sample(name: string, role: string, ovr: number, status: Status): Row {
  const bowler = /bowl|spin|pace/i.test(role);
  const all = /all/i.test(role);
  const bat = Math.min(95, ovr + (bowler ? -34 : all ? -4 : 2) + seed(name, 5));
  const bwl = Math.min(95, ovr + (bowler ? 2 : all ? -6 : -46) + seed(name + 'b', 5));
  return { id: name, name, role, age: 20 + seed(name + 'a', 13), ovr, pot: Math.min(95, ovr + 3 + seed(name + 'p', 11)), bat, bwl: Math.max(12, bwl), fld: Math.min(95, ovr + 4 + seed(name + 'f', 8)), status };
}

function Chevron({ s = 14 }: { s?: number }) {
  return <Svg width={s} height={s} viewBox="0 0 24 24"><Path d="M5 9l7 7 7-7" fill="none" stroke={ui.title} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
function Right() {
  return <Svg width={14} height={22} viewBox="0 0 10 16"><Path d="M1.5 1.5 L8 8 L1.5 14.5" fill="none" stroke={ui.cyan} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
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
function Count({ label, n }: { label: string; n: number }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ color: ui.cyanText, fontSize: 11.5, lineHeight: 15, fontFamily: font.regular }}>{label}</Text>
      <Text style={[{ color: ui.title, fontSize: 26, lineHeight: 30, fontStyle: 'italic', fontFamily: font.heading }, num]}>{n}</Text>
    </View>
  );
}
function Stat({ label, v }: { label: string; v: number }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ color: '#C9D6E0', fontSize: 10.5, lineHeight: 13, fontFamily: font.semibold }}>{label}</Text>
      <Text style={[{ color: ui.title, fontSize: 19, lineHeight: 22, fontStyle: 'italic', fontFamily: font.bold }, num]}>{v}</Text>
    </View>
  );
}

function PlayerRow({ p }: { p: Row }) {
  const [box, setBox] = useState({ w: 374, h: 108 });
  const { w, h } = box;
  const shape = plateShape(w, h);
  const t = tierOf(p.ovr);
  const sc = STATUS_C[p.status];
  const id = `sq${p.id.replace(/\W/g, '')}`;
  return (
    <Pressable onPress={() => go(R.player)} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.role}, age ${p.age}, overall ${p.ovr}, potential ${p.pot}. ${p.status.toLowerCase()}. Open player`} onLayout={(e) => setBox({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })} style={({ pressed }) => ({ minHeight: 108, opacity: pressed ? 0.92 : 1 })}>
      <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id={`${id}F`} x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={ui.plateFrom} /><Stop offset="0.45" stopColor={ui.plateMid} /><Stop offset="1" stopColor={ui.plateTo} /></LinearGradient>
          <LinearGradient id={`${id}P`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#2A6A9C" /><Stop offset="1" stopColor="#0F3556" /></LinearGradient>
          <LinearGradient id={`${id}G`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0.5" stopColor="#0B0C12" stopOpacity="0" /><Stop offset="1" stopColor="#0B0C12" stopOpacity="0.65" /></LinearGradient>
          <LinearGradient id={`${id}S`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.07" /><Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" /></LinearGradient>
          <ClipPath id={`${id}C`}><Polygon points={shape} /></ClipPath>
        </Defs>
        <Polygon points={shape} fill={`url(#${id}F)`} />
        <G clipPath={`url(#${id}C)`}>
          <Rect x={0} y={0} width={PW} height={h} fill={`url(#${id}P)`} />
          {[14, 40, 66, 92].map((x) => <Line key={x} x1={x} y1={0} x2={x - 34} y2={h} stroke="rgba(150,210,255,0.14)" strokeWidth={9} />)}
          <Rect x={0} y={0} width={PW} height={h} fill={`url(#${id}G)`} />
          <Rect x={PW} y={0} width={w - PW} height={h} fill={`url(#${id}S)`} />
          <Line x1={PW} y1={0} x2={PW} y2={h} stroke={ui.plateLine} strokeWidth={1} />
        </G>
        <Polygon points={shape} fill="none" stroke={ui.plateLine} strokeWidth={1} strokeLinejoin="round" />
        <Line x1={24} y1={1.5} x2={w - 10} y2={1.5} stroke="rgba(255,255,255,0.16)" strokeWidth={1} />
      </Svg>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: PW, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
        <PlayerEmblem name={p.name} size={60} accent={t.c} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'stretch', paddingLeft: PW + 10, paddingRight: 4, paddingVertical: 9 }}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text numberOfLines={1} style={{ color: ui.title, fontSize: 19, lineHeight: 23, letterSpacing: 0.4, fontFamily: font.heading }}>{p.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 6 }}>
            <Text numberOfLines={1} style={{ color: ui.cyanText, fontSize: 12.5, lineHeight: 17, fontFamily: font.regular, flexShrink: 1 }}>{p.role} · {p.age} yrs</Text>
            <Text style={{ color: ui.title, fontSize: 12, fontFamily: font.semibold }}>POT <Text style={[{ color: ui.cyan, fontSize: 16, fontFamily: font.heading }, num]}>{p.pot}</Text></Text>
          </View>
          <View style={{ height: 1, backgroundColor: ui.divider, marginVertical: 4 }} />
          <View style={{ flexDirection: 'row', paddingRight: 6 }}>
            <Stat label="BAT" v={p.bat} />
            <Stat label="BWL" v={p.bwl} />
            <Stat label="FLD" v={p.fld} />
          </View>
        </View>
        <View style={{ width: 1, backgroundColor: ui.divider, marginVertical: 4 }} />
        <View style={{ width: 84, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
          <Text style={{ color: ui.title, fontSize: 12, fontFamily: font.semibold }}>OVR</Text>
          <Text style={[{ color: ui.title, fontSize: 28, lineHeight: 32, fontStyle: 'italic', fontFamily: font.heading }, num]}>{p.ovr}</Text>
          <Text style={{ color: sc, fontSize: 11.5, letterSpacing: 0.4, fontFamily: font.bold }}>{p.status}</Text>
        </View>
        <View style={{ width: 22, alignItems: 'center', justifyContent: 'center' }}><Right /></View>
      </View>
    </Pressable>
  );
}

export default function SquadScreen() {
  const { xi, bench } = useXI();
  const { lineupSaved, signed } = useSession();
  const [q, setQ] = useState('');
  const [rf, setRf] = useState(0);
  const [asc, setAsc] = useState(false);

  const poolRole = (n: string) => STARTER_POOL.find((p) => p.name === n);
  const rows: Row[] = [
    ...xi.map((p) => sample(p.n, p.role, p.r, 'STARTER')),
    ...signed.filter((g) => !xi.some((p) => p.n === g.name) && !bench.includes(g.name)).map((g): Row => ({ id: g.id, name: g.name, role: g.role, age: g.age, ovr: g.rating, pot: g.pot ?? g.rating, bat: g.bat ?? 0, bwl: g.bwl ?? 0, fld: g.fld ?? 0, status: 'UNSELECTED' })),
    ...bench.map((n) => sample(n, poolRole(n)?.role ?? 'Batter', poolRole(n)?.rating ?? 60, 'RESERVE')),
  ];
  const n = (re: RegExp) => rows.filter((r) => re.test(r.role)).length;
  const counts = { Batters: n(/^(opening )?bat/i), Keepers: n(/keep/i), 'All-rounders': n(/all/i), Pace: n(/pace/i), Spin: n(/spin/i) };

  const re = ROLE_FILTERS[rf].re;
  const shown = rows.filter((r) => (!re || re.test(r.role)) && r.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (asc ? a.ovr - b.ovr : b.ovr - a.ovr));
  const groups: { t: string; re: RegExp }[] = [
    { t: 'BATTERS', re: /^(opening )?bat/i }, { t: 'KEEPERS', re: /keep/i }, { t: 'ALL-ROUNDERS', re: /all/i }, { t: 'BOWLERS', re: /bowl|spin|pace/i },
  ];

  const tabs = [
    { k: 'p', label: 'Players', on: true, press: () => undefined },
    { k: 'x', label: 'Playing XI', on: false, press: () => go(R.lineup) },
    { k: 't', label: 'Training', on: false, press: () => go(R.train) },
  ];

  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <AppHeader />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 8, paddingTop: 10, paddingBottom: 20, gap: 12 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <TabStrip items={tabs.map((t) => ({ key: t.k, label: t.label, active: t.on, onPress: t.press }))} />

        <Plate id="sqb" minHeight={150}>
          <View style={{ padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: ui.title, fontSize: 18, letterSpacing: 0.6, fontStyle: 'italic', fontFamily: font.heading }}>SQUAD BALANCE</Text>
              <Text style={{ color: ui.cyan, fontSize: 14, fontFamily: font.semibold }}>Analysis ›</Text>
            </View>
            <View style={{ flexDirection: 'row' }}>
              {Object.entries(counts).map(([k, v]) => <Count key={k} label={k} n={v} />)}
            </View>
            <View style={{ height: 1, backgroundColor: ui.divider }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Svg width={22} height={22} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={10} fill="none" stroke={lineupSaved ? color.action : '#8794A8'} strokeWidth={2} /><Path d="M7 12.5l3.5 3.5L17 9" fill="none" stroke={lineupSaved ? color.action : '#8794A8'} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>
              <View style={{ flex: 1 }}>
                <Text style={{ color: lineupSaved ? color.action : ui.title, fontSize: 15, fontFamily: font.bold }}>{lineupSaved ? 'Playing XI saved' : 'Playing XI not saved'}</Text>
                <Text style={{ color: ui.cyanText, fontSize: 12.5, fontFamily: font.regular }}>{xi.length} starters · {bench.length} reserves</Text>
              </View>
              <Pressable onPress={() => go(R.lineup)} accessibilityRole="button" accessibilityLabel="Edit playing XI" style={{ minHeight: 40, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: ui.cyan, transform: [{ skewX: '-12deg' }] }}>
                <Text style={{ color: ui.title, fontSize: 14, fontFamily: font.heading, transform: [{ skewX: '12deg' }] }}>Edit XI ›</Text>
              </Pressable>
            </View>
          </View>
        </Plate>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Para height={46} slant={14} id="sqs" style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 16, gap: 12 }}>
              <Svg width={22} height={22} viewBox="0 0 24 24"><Circle cx={10.5} cy={10.5} r={6.5} fill="none" stroke={ui.title} strokeWidth={2.2} /><Path d="M15.5 15.5L21 21" stroke={ui.title} strokeWidth={2.2} strokeLinecap="round" /></Svg>
              <TextInput value={q} onChangeText={setQ} placeholder="Search players" placeholderTextColor="#9FB3C4" accessibilityLabel="Search players" autoCorrect={false} style={{ flex: 1, color: ui.title, fontSize: 16, fontFamily: font.regular, minHeight: 44, paddingVertical: 0 }} />
            </View>
          </Para>
          <Pressable onPress={() => { setQ(''); setRf(0); setAsc(false); }} accessibilityRole="button" accessibilityLabel="Reset search and filters" style={{ width: 58 }}>
            <Para height={46} slant={10} id="sqr">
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

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 }}>
          <Dropdown id="sd1" label={ROLE_FILTERS[rf].label} onPress={() => setRf((rf + 1) % ROLE_FILTERS.length)} />
          <Dropdown id="sd2" label={asc ? 'Rating: low' : 'Role order'} onPress={() => setAsc(!asc)} />
          <View style={{ width: 1, height: 26, backgroundColor: ui.divider }} />
          <View accessible accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel="Compare players, not available yet" style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M5 20V12M12 20V4M19 20V9" stroke={ui.title} strokeWidth={4} strokeLinecap="butt" /></Svg>
            <Text style={{ color: ui.title, fontSize: 13.5, fontFamily: font.semibold }}>Compare</Text>
          </View>
        </View>

        {shown.length === 0 ? <Text style={{ color: ui.cyanText, fontSize: 14, fontFamily: font.regular, textAlign: 'center', paddingVertical: 20 }}>No players match. Try another role or clear your search.</Text> : null}
        {groups.map((g) => {
          const list = shown.filter((r) => g.re.test(r.role) && (g.t !== 'BATTERS' || !/keep/i.test(r.role)) && (g.t !== 'BOWLERS' || !/all/i.test(r.role)));
          return list.length ? (
            <View key={g.t} style={{ gap: 10 }}>
              <SectionTitle title={`${g.t.charAt(0)}${g.t.slice(1).toLowerCase()} (${list.length})`} tone={ui.cyan} />
              {list.map((p) => <PlayerRow key={p.id} p={p} />)}
            </View>
          ) : null;
        })}
      </ScrollView>
      <FirstTip id="squad" title="Pick your XI" body="Choose 11 players and a plan before each match, then save. A gold dot on this tab means your lineup is not saved." />
      <TabBar active="Squad" />
    </View>
  );
}
