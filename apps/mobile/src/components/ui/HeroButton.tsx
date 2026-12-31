import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Polygon, Path, Stop } from 'react-native-svg';

const H = 46;
const SLANT = 0.071; // 7.1% of width, as specified
const INK = '#FFFFFF';
const HEAD = 'BarlowCondensed_800ExtraBold_Italic';

// Primary hero button: golden parallelogram drawn as its own SVG layer (text and icon are not skewed).
// Surface grain is not drawn: react-native-svg has no noise filter, so native and web stay identical.
export function HeroButton({ label, onPress, hint, a11yLabel, inline, disabled }: { label: string; onPress: () => void; hint?: string; a11yLabel: string; inline?: boolean; disabled?: boolean }) {
  const [w, setW] = useState(273);
  const [down, setDown] = useState(false);
  const s = Math.round(w * SLANT * 10) / 10;
  const pts = `${s},0 ${w},0 ${w - s},${H} 0,${H}`;
  const dy = down ? 1 : 2;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      style={inline ? { flex: 1, height: H + 5, opacity: disabled ? 0.45 : 1 } : { position: 'absolute', left: '15%', right: '15%', bottom: 18, height: H, opacity: disabled ? 0.45 : 1 }}
    >
      <Svg width={w} height={H + 5} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        <Defs>
          <LinearGradient id="hbFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#6F8CFF" />
            <Stop offset="0.3" stopColor="#4F72FF" />
            <Stop offset="0.65" stopColor="#3D63F5" />
            <Stop offset="1" stopColor="#2C47B8" />
          </LinearGradient>
        </Defs>
        {/* short contact shadow, close to the perimeter */}
        <Polygon points={pts} transform={`translate(0 ${dy + 1})`} fill="#000" opacity={0.22} />
        <Polygon points={pts} transform={`translate(0 ${dy})`} fill="#000" opacity={0.5} />
        <Polygon points={pts} fill="url(#hbFill)" />
        {down ? <Polygon points={pts} fill="#101A4A" opacity={0.16} /> : null}
        {/* bevel: top highlight, lit left edge, shaded right edge */}
        <Line x1={s} y1={0.5} x2={w} y2={0.5} stroke="#B7CBFF" strokeWidth={1} opacity={0.9} />
        <Line x1={s} y1={0} x2={0} y2={H} stroke="#8FB0FF" strokeWidth={1} opacity={0.6} />
        <Line x1={w} y1={0} x2={w - s} y2={H} stroke="#1B2557" strokeWidth={1} opacity={0.5} />
        {/* bottom: bright rim, then a darker line underneath */}
        <Line x1={0} y1={H - 1.5} x2={w - s} y2={H - 1.5} stroke="#8FB0FF" strokeWidth={1} opacity={0.85} />
        <Line x1={0} y1={H - 0.5} x2={w - s} y2={H - 0.5} stroke="#1B2557" strokeWidth={1} opacity={0.8} />
      </Svg>
      <View style={{ height: H, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ color: INK, fontFamily: HEAD, fontSize: 22, lineHeight: 24, letterSpacing: 0.3, flexShrink: 1 }}>{label}</Text>
        <Svg width={10} height={16} viewBox="0 0 10 16" style={{ marginLeft: 10 }}>
          <Path d="M1.5 1.5 L8 8 L1.5 14.5" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="butt" strokeLinejoin="miter" />
        </Svg>
      </View>
    </Pressable>
  );
}
