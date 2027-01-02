import { useState } from 'react';
import { Platform, Pressable, Text, TextStyle, View } from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Line } from 'react-native-svg';
import { Crest } from '@/components/ui/icons';
import { formatInr } from '@/lib/money';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { useSession } from '@/lib/session';

// Home header, three layers: foundation, recessed resource strip, raised angular team panel.
// All geometry is proportional to the measured width (baseline 390px). Content height excludes the safe-area inset.
const HEADER_H = 58;
const STRIP_TOP = 9;
const STRIP_H = 38;
const PANEL_BOTTOM = 55;
const TOP_RIGHT = 0.46; // raised panel upper-right corner, share of width
const BOTTOM_RIGHT = 0.38; // raised panel lower-right corner, share of width
// Status-bar / notch inset on a device; 0 on web and in the canvas, so no empty band shows there.
const TOP_INSET = initialWindowMetrics?.insets.top ?? (Platform.OS === 'web' ? 0 : 24);
const HEAD = 'BarlowCondensed_800ExtraBold_Italic';

// Web/canvas gets a gradient clipped to the glyphs; native falls back to the mid tone (no extra native packages).
function metal(top: string, mid: string, bottom: string, solid: string): TextStyle {
  if (Platform.OS !== 'web') return { color: solid };
  return {
    backgroundImage: `linear-gradient(180deg, ${top} 0%, ${mid} 50%, ${bottom} 100%)`,
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    color: 'transparent',
    filter: 'drop-shadow(0 -0.5px 0 rgba(255,255,255,0.3)) drop-shadow(0 1px 0 rgba(2,8,14,0.85))',
  } as unknown as TextStyle;
}

function CreditTicket() {
  return (
    <Svg width={18} height={11} viewBox="0 0 18 11">
      <Defs>
        <LinearGradient id="tkTop" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#65E5FF" />
          <Stop offset="0.45" stopColor="#0BC9F0" />
          <Stop offset="1" stopColor="#0784B7" />
        </LinearGradient>
      </Defs>
      {/* lower thickness */}
      <Polygon points="1.2,8.2 15.4,8.2 15.9,10.2 0.7,10.2" fill="#075E80" />
      {/* upper surface: angled left and right edges */}
      <Polygon points="3.4,0.6 17.2,0.6 14.6,8.2 0.8,8.2" fill="url(#tkTop)" />
      <Polygon points="3.4,0.6 17.2,0.6 17,1.2 3.6,1.2" fill="#65E5FF" opacity={0.85} />
      {/* embossed credit symbol */}
      <Circle cx="9.4" cy="4.6" r="2.1" fill="none" stroke="#0784B7" strokeWidth="0.9" />
      <Circle cx="9.4" cy="5" r="2.1" fill="none" stroke="#9DEEFF" strokeWidth="0.5" opacity={0.7} />
    </Svg>
  );
}

function GoldCoin() {
  return (
    <Svg width={16} height={17} viewBox="0 0 16 17">
      <Defs>
        <LinearGradient id="coinFace" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE88A" />
          <Stop offset="0.5" stopColor="#FFD649" />
          <Stop offset="1" stopColor="#F6B82A" />
        </LinearGradient>
      </Defs>
      <Ellipse cx="8" cy="15.4" rx="5.6" ry="1.1" fill="#000" opacity={0.35} />
      <Circle cx="8" cy="8.6" r="7.4" fill="#C88916" />
      <Circle cx="8" cy="8" r="7.4" fill="#F6B82A" />
      <Circle cx="8" cy="8" r="5.6" fill="url(#coinFace)" />
      <Circle cx="8" cy="8" r="5.6" fill="none" stroke="#FFE88A" strokeWidth="0.7" opacity={0.9} />
    </Svg>
  );
}

function BellIcon() {
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id="bellMetal" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#BFCFD9" />
        </LinearGradient>
      </Defs>
      <G transform="translate(0 0.8)" opacity={0.55}>
        <Path d="M12 3C8.6 3 6.6 5.4 6.6 8.8V12.2C6.6 14 5.4 15.2 4 16.4H20C18.6 15.2 17.4 14 17.4 12.2V8.8C17.4 5.4 15.4 3 12 3Z" fill="none" stroke="#02080E" strokeWidth="1.8" strokeLinejoin="round" />
      </G>
      <Path d="M12 3C8.6 3 6.6 5.4 6.6 8.8V12.2C6.6 14 5.4 15.2 4 16.4H20C18.6 15.2 17.4 14 17.4 12.2V8.8C17.4 5.4 15.4 3 12 3Z" fill="none" stroke="url(#bellMetal)" strokeWidth="1.8" strokeLinejoin="round" />
      <Line x1="12" y1="1.4" x2="12" y2="3.2" stroke="url(#bellMetal)" strokeWidth="1.8" strokeLinecap="round" />
      <Path d="M9.4 19.2A2.7 2.7 0 0 0 14.6 19.2" fill="none" stroke="url(#bellMetal)" strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

function splitName(name: string): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [name.trim().toUpperCase()];
  const cut = Math.ceil(words.length / 2);
  return [words.slice(0, cut).join(' ').toUpperCase(), words.slice(cut).join(' ').toUpperCase()];
}

function Divider({ h, strong }: { h: number; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', height: h }}>
      <View style={{ width: 1, backgroundColor: strong ? '#DCE6EC' : '#31536A' }} />
      <View style={{ width: 1, backgroundColor: strong ? 'rgba(2,8,14,0.8)' : 'rgba(2,8,14,0.6)' }} />
    </View>
  );
}

function HomeHeader({ clubName, purse, coins, unread }: { clubName: string; purse: number; coins: number; unread: boolean }) {
  const [w, setW] = useState(390);
  const topR = Math.round(w * TOP_RIGHT);
  const botR = Math.round(w * BOTTOM_RIGHT);
  const panel = `0,0 ${topR},0 ${botR},${PANEL_BOTTOM} 0,${PANEL_BOTTOM}`;
  const shadow = `0,0 ${topR + 3},0 ${botR + 3},${PANEL_BOTTOM + 2} 0,${PANEL_BOTTOM + 2}`;
  const lines = splitName(clubName);
  const nameW = Math.max(60, botR - 76 - 6);

  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ paddingTop: TOP_INSET, backgroundColor: '#061B29' }}>
      <View style={{ height: HEADER_H }}>
        <Svg width={w} height={HEADER_H} style={{ position: 'absolute' }}>
          <Defs>
            <RadialGradient id="hdGlow" cx="0.8" cy="0" rx="0.6" ry="1.1">
              <Stop offset="0" stopColor="#103752" stopOpacity="0.9" />
              <Stop offset="1" stopColor="#103752" stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id="hdPanel" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#0B2A3C" />
              <Stop offset="1" stopColor="#051924" />
            </LinearGradient>
            <LinearGradient id="hdStrip" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#02101A" />
              <Stop offset="0.25" stopColor="#041722" />
              <Stop offset="1" stopColor="#041722" />
            </LinearGradient>
          </Defs>
          {/* Layer 1: foundation + soft blue light + oversized diagonal accent */}
          <Rect x="0" y="0" width={w} height={HEADER_H} fill="#061B29" />
          <Rect x="0" y="0" width={w} height={HEADER_H} fill="url(#hdGlow)" />
          <Polygon points={`${w * 0.62},0 ${w * 0.76},0 ${w * 0.7},${STRIP_TOP} ${w * 0.56},${STRIP_TOP}`} fill="#103752" opacity={0.55} />
          <Polygon points={`${w * 0.8},0 ${w * 0.9},0 ${w * 0.84},${STRIP_TOP} ${w * 0.74},${STRIP_TOP}`} fill="#103752" opacity={0.35} />
          {/* Layer 2: recessed resource strip with inset shadow */}
          <Rect x="0" y={STRIP_TOP} width={w} height={STRIP_H} fill="url(#hdStrip)" />
          <Line x1="0" y1={STRIP_TOP + STRIP_H} x2={w} y2={STRIP_TOP + STRIP_H} stroke="#0C2A3C" strokeWidth="1" />
          {/* Layer 3: raised team panel (contact shadow, body, edges) */}
          <Polygon points={shadow} fill="#010A10" opacity={0.55} />
          <Polygon points={panel} fill="url(#hdPanel)" />
          <Line x1={topR} y1="0" x2={botR} y2={PANEL_BOTTOM} stroke="#3C7CA3" strokeWidth="1" opacity={0.85} />
          <Line x1={topR + 1} y1="0" x2={botR + 1} y2={PANEL_BOTTOM} stroke="#02080E" strokeWidth="1" opacity={0.7} />
          <Line x1="0" y1={PANEL_BOTTOM} x2={botR} y2={PANEL_BOTTOM} stroke="#28546B" strokeWidth="1" />
          <Line x1="0" y1={PANEL_BOTTOM + 1} x2={botR} y2={PANEL_BOTTOM + 1} stroke="#02080E" strokeWidth="1" opacity={0.7} />
        </Svg>

        {/* Team identity */}
        <View style={{ position: 'absolute', left: 13, top: 10, height: 36, justifyContent: 'center' }}>
          <Crest name={clubName} size={36} />
        </View>
        <View style={{ position: 'absolute', left: 60, top: 13, height: 30 }}>
          <Divider h={30} strong />
        </View>
        <View style={{ position: 'absolute', left: 70, top: 0, height: PANEL_BOTTOM, width: nameW, justifyContent: 'center' }} accessible accessibilityRole="header" accessibilityLabel={clubName}>
          {lines.map((l, i) => (
            <Text key={i} numberOfLines={1} style={[{ fontSize: 16, lineHeight: 15, fontFamily: HEAD, letterSpacing: 0.3, textTransform: 'uppercase' }, metal('#FFFFFF', '#EDF5FA', '#BFCFD9', '#EDF5FA')]}>{l}</Text>
          ))}
        </View>

        {/* Resources, kept clear of the diagonal */}
        <View style={{ position: 'absolute', right: 0, top: STRIP_TOP, height: STRIP_H, left: topR + 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
          <Pressable onPress={() => go(R.wallet)} accessibilityRole="button" accessibilityLabel={`Wallet. Purse ${formatInr(purse)}, ${coins} coins`} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }} style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
            <CreditTicket />
            <Text numberOfLines={1} style={[{ fontSize: 13.5, fontFamily: 'Roboto_700Bold', fontVariant: ['tabular-nums'] }, metal('#FFFFFF', '#F1F6F9', '#C9D6DE', '#F1F6F9')]}>{formatInr(purse)}</Text>
          </View>
          <View style={{ marginHorizontal: 10 }}><Divider h={15} /></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <GoldCoin />
            <Text numberOfLines={1} style={[{ fontSize: 13.5, fontFamily: 'Roboto_700Bold', fontVariant: ['tabular-nums'] }, metal('#FFFFFF', '#F1F6F9', '#C9D6DE', '#F1F6F9')]}>{coins}</Text>
          </View>
          </Pressable>
          <View style={{ marginLeft: 10 }}><Divider h={15} /></View>
          <Pressable onPress={() => go(R.activity)} accessibilityRole="button" accessibilityLabel={unread ? 'Activity, new items' : 'Activity'} style={{ width: 44, height: 52, alignItems: 'center', justifyContent: 'center' }}>
            <BellIcon />
            {unread ? <View style={{ position: 'absolute', top: 16, right: 11, width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF4855' }} /> : null}
          </Pressable>
        </View>
      </View>
    </View>
  );
}


// The app header for the five tab roots: club identity, purse, coins, notifications. Render it above the scroll area so it stays fixed.
export function AppHeader() {
  const ss = useSession();
  return <HomeHeader clubName={ss.clubName.trim()} purse={ss.purse - ss.reserved} coins={ss.coins} unread={!ss.flags.allRead && (ss.bids.length > 0 || !ss.lineupSaved)} />;
}
