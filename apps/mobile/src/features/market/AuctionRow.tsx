import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Line, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { PlayerEmblem, tierOf } from '@/components/ui/art';
import type { Listing } from '@/components/ui/PlayerCard';
import { plateShape } from '@/components/ui/Plate';
import { formatInr, formatInrSpoken } from '@/lib/money';
import { color, font, ui } from '@/theme/tokens';

const num = { fontVariant: ['tabular-nums' as const] };
const PW = 78; // portrait panel width

function Bookmark({ on }: { on: boolean }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M6 3h12v18l-6-4.5L6 21z" fill={on ? ui.cyan : 'none'} stroke={on ? ui.cyan : ui.title} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

function Stat({ label, v }: { label: string; v?: number }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ color: '#C9D6E0', fontSize: 10.5, lineHeight: 13, fontFamily: font.semibold }}>{label}</Text>
      <Text style={[{ color: ui.title, fontSize: 19, lineHeight: 22, fontFamily: font.bold }, num]}>{v ?? '–'}</Text>
    </View>
  );
}

// One auction lot, laid out like the approved reference: full-bleed portrait panel with OVR, name/role/POT with BAT/BWL/FLD,
// then price, status/time and the action. Portrait is a generated emblem (no real athlete artwork). POT/attributes/bidders are
// sample data until the API provides them.
export function AuctionRow({ l, myMax, watched, onWatch, onOpen, onBid }: { l: Listing; myMax?: number; watched: boolean; onWatch: () => void; onOpen: () => void; onBid: () => void }) {
  const [box, setBox] = useState({ w: 374, h: 108 });
  const { w, h } = box;
  const shape = plateShape(w, h);
  const t = tierOf(l.rating);
  const outbid = myMax !== undefined && !l.leading;
  const status = l.leading ? { txt: 'LEADING', c: color.action } : outbid ? { txt: 'OUTBID', c: ui.danger } : null;
  const cta = outbid ? 'RAISE BID' : myMax !== undefined ? 'MANAGE BID' : 'BID';
  const gold = outbid;
  const id = `au${l.id}`;
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${l.name}, ${l.role}, age ${l.age}, overall ${l.rating}${l.pot ? `, potential ${l.pot}` : ''}. Current price ${formatInrSpoken(l.price)}. ${l.ends} left.${status ? ` ${status.txt.toLowerCase()}.` : ''}`}
      onLayout={(e) => setBox({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}
      style={({ pressed }) => ({ minHeight: 108, opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.995 : 1 }] })}
    >
      <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id={`${id}F`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={ui.plateFrom} />
            <Stop offset="0.45" stopColor={ui.plateMid} />
            <Stop offset="1" stopColor={ui.plateTo} />
          </LinearGradient>
          <LinearGradient id={`${id}P`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2A6A9C" />
            <Stop offset="1" stopColor="#0F3556" />
          </LinearGradient>
          <LinearGradient id={`${id}G`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.5" stopColor="#0B0C12" stopOpacity="0" />
            <Stop offset="1" stopColor="#0B0C12" stopOpacity="0.65" />
          </LinearGradient>
          <LinearGradient id={`${id}S`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.07" />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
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
        {status ? <Line x1={22} y1={1} x2={1} y2={h - 10} stroke={status.c} strokeWidth={3} /> : null}
      </Svg>

      {/* Portrait emblem + OVR */}
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: PW, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 26 }} pointerEvents="none">
        <PlayerEmblem name={l.name} size={64} accent={t.c} />
      </View>
      <View style={{ position: 'absolute', left: 4, bottom: 6, backgroundColor: ui.ink, borderWidth: 1, borderColor: ui.plateLine, paddingHorizontal: 8, paddingVertical: 1, transform: [{ skewX: '-12deg' }] }} pointerEvents="none">
        <Text style={[{ color: ui.title, fontSize: 13, lineHeight: 17, fontFamily: font.heading }, num]}>OVR {l.rating}</Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'stretch', paddingLeft: PW + 8, paddingRight: 8, paddingVertical: 9, gap: 6 }}>
        {/* Name, role, potential, attributes */}
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text numberOfLines={1} style={{ color: ui.title, fontSize: 19, lineHeight: 23, letterSpacing: 0.4, fontFamily: font.heading }}>{l.name}</Text>
          <Text numberOfLines={1} style={{ color: ui.cyanText, fontSize: 12.5, lineHeight: 16, fontFamily: font.regular }}>{l.role} · {l.age} yrs</Text>
          {l.pot ? <Text style={{ color: ui.title, fontSize: 12.5, lineHeight: 19, fontFamily: font.semibold }}>POT <Text style={{ color: ui.cyan, fontSize: 17, fontFamily: font.heading }}>{l.pot}</Text></Text> : null}
          <View style={{ height: 1, backgroundColor: ui.divider, marginTop: 2, marginBottom: 3 }} />
          <View style={{ flexDirection: 'row' }}>
            <Stat label="BAT" v={l.bat} />
            <Stat label="BWL" v={l.bwl} />
            <Stat label="FLD" v={l.fld} />
          </View>
        </View>

        <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: ui.divider }} />

        {/* Price, status/time, action */}
        <View style={{ width: 140, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={{ color: ui.title, fontSize: 11, lineHeight: 14, fontFamily: font.regular }}>Current price</Text>
              <Text style={[{ color: ui.title, fontSize: 24, lineHeight: 28, letterSpacing: 0.4, fontFamily: font.heading }, num]}>{formatInr(l.price)}</Text>
            </View>
            <Pressable onPress={onWatch} hitSlop={12} accessibilityRole="button" accessibilityLabel={watched ? `Remove ${l.name} from watchlist` : `Add ${l.name} to watchlist`}>
              <Bookmark on={watched} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {status ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: status.c }} /><Text style={{ color: status.c, fontSize: 13.5, lineHeight: 16, letterSpacing: 0.4, fontFamily: font.heading }}>{status.txt}</Text></View> : l.bidders ? <Text style={[{ color: ui.title, fontSize: 11.5, fontFamily: font.regular }, num]}>{l.bidders} bidders</Text> : null}
            {status || l.bidders ? <View style={{ width: 1, height: 12, backgroundColor: ui.divider }} /> : null}
            <Text style={[{ color: ui.title, fontSize: 11.5, lineHeight: 15, fontFamily: font.regular }, num]}>{l.ends} left</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {myMax !== undefined ? (
              <View style={{ width: 66, minHeight: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: ui.plateMid, borderWidth: 1, borderColor: ui.plateLine, transform: [{ skewX: '-12deg' }] }}>
                <View style={{ alignItems: 'center', transform: [{ skewX: '12deg' }] }}><Text style={{ color: ui.cyanText, fontSize: 9, lineHeight: 11, fontFamily: font.regular }}>Your max</Text><Text style={[{ color: ui.title, fontSize: 12, lineHeight: 14, fontFamily: font.bold }, num]}>{formatInr(myMax)}</Text></View>
              </View>
            ) : null}
            <Pressable
              onPress={onBid}
              accessibilityRole="button"
              accessibilityLabel={`${cta.toLowerCase()} on ${l.name}`}
              style={({ pressed }) => ({ flex: 1, minHeight: 30, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: gold ? ui.cta : ui.cyan, backgroundColor: gold ? ui.cta : 'rgba(76,194,255,0.06)', opacity: pressed ? 0.8 : 1, transform: [{ skewX: '-12deg' }] })}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: gold ? ui.onCta : ui.title, fontSize: 15, lineHeight: 18, fontFamily: font.heading, transform: [{ skewX: '12deg' }] }}>{cta}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
