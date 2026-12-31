import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';

// Original illustrations only. No real people, clubs, leagues or venues.

// Night stadium banner: floodlights, stands, pitch. Used as the hero on Home.
export function StadiumBanner({ height = 170 }: { height?: number }) {
  const poles = [38, 120, 270, 352];
  return (
    <View style={{ width: '100%', height, overflow: 'hidden' }} accessible accessibilityRole="image" accessibilityLabel="Floodlit stadium at night">
      <Svg width="100%" height="100%" viewBox="0 0 390 170" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0A0F3A" />
            <Stop offset="0.7" stopColor="#3A2BA8" />
            <Stop offset="1" stopColor="#7A3FD8" />
          </LinearGradient>
          <LinearGradient id="turf" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2C47B8" />
            <Stop offset="1" stopColor="#1B2557" />
          </LinearGradient>
          <RadialGradient id="beam" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="0.35" stopColor="#BFD4FF" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#7A8CFF" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="stand" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1B2470" />
            <Stop offset="1" stopColor="#0B1030" />
          </LinearGradient>
        </Defs>
        <Rect width="390" height="170" fill="url(#sky)" />
        {/* light streaks */}
        <Path d="M-20 170 L120 0 L150 0 L10 170 Z" fill="#B66BFF" fillOpacity="0.12" />
        <Path d="M240 170 L380 0 L410 0 L270 170 Z" fill="#8FB0FF" fillOpacity="0.12" />
        {/* stands */}
        <Path d="M0 96 Q195 40 390 96 V170 H0 Z" fill="url(#stand)" />
        <Path d="M0 108 Q195 56 390 108" fill="none" stroke="#5B6CFF" strokeOpacity="0.5" strokeWidth="2" />
        <Path d="M0 122 Q195 72 390 122" fill="none" stroke="#5B6CFF" strokeOpacity="0.3" strokeWidth="2" />
        {/* crowd dots */}
        {Array.from({ length: 46 }).map((_, i) => (
          <Circle key={i} cx={10 + i * 8.3} cy={104 + Math.sin(i * 0.9) * 3 + 8 - Math.abs(i - 23) * 0.25} r="1.3" fill={i % 3 === 0 ? '#FFB020' : '#A9B6D6'} fillOpacity="0.55" />
        ))}
        {/* pitch */}
        <Ellipse cx="195" cy="150" rx="210" ry="36" fill="url(#turf)" />
        <Ellipse cx="195" cy="150" rx="150" ry="24" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
        <Rect x="178" y="136" width="34" height="28" rx="2" fill="#B7CBFF" fillOpacity="0.55" />
        {/* floodlights */}
        {poles.map((x, i) => (
          <Rect key={`p${i}`} x={x - 1.5} y={46 + (i % 2) * 6} width="3" height="60" fill="#0B1030" />
        ))}
        {poles.map((x, i) => (
          <Circle key={`b${i}`} cx={x} cy={44 + (i % 2) * 6} r="26" fill="url(#beam)" />
        ))}
        {poles.map((x, i) => (
          <Rect key={`h${i}`} x={x - 9} y={40 + (i % 2) * 6} width="18" height="7" rx="2" fill="#FFFFFF" />
        ))}
      </Svg>
    </View>
  );
}

// Procedural player emblem: no per-player image assets, so it scales to any number of players.
// Pattern, hue and monogram all derive from the player's name; it is not a portrait.
export function hashOf(str: string) {
  let h = 0;
  for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function PlayerEmblem({ name, size = 96, accent = '#F4F7FF' }: { name: string; size?: number; accent?: string }) {
  const h = hashOf(name);
  const hue = h % 360;
  const bars = 3 + (h % 4);
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const lines = Array.from({ length: bars }, (_, i) => i);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityRole="image" accessibilityLabel={`${name} emblem`}>
      <Defs>
        <LinearGradient id={`em${h}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={`hsl(${hue} 80% 62%)`} />
          <Stop offset="1" stopColor={`hsl(${(hue + 30) % 360} 70% 28%)`} />
        </LinearGradient>
      </Defs>
      {lines.map((i) => (
        <Path key={i} d={`M${-10 + i * (130 / bars)} 100 L${30 + i * (130 / bars)} 0`} stroke={`hsl(${hue} 80% 70%)`} strokeOpacity="0.18" strokeWidth={6 + (h % 5)} />
      ))}
      <Path d="M50 8 L86 28 V68 L50 90 L14 68 V28 Z" fill={`url(#em${h})`} stroke={accent} strokeOpacity="0.9" strokeWidth="3" strokeLinejoin="round" />
      <Path d="M50 8 L86 28 V44 C70 38 30 38 14 44 V28 Z" fill="#FFFFFF" fillOpacity="0.14" />
      <SvgText x="50" y="63" fontSize="32" fontWeight="900" fill="#FFFFFF" textAnchor="middle">{initials}</SvgText>
    </Svg>
  );
}

// Tier shown by shape (count of diamonds) and a text label next to it.
export function tierOf(rating: number) {
  return rating >= 80 ? { name: 'Elite', n: 4, c: '#FFB020' } : rating >= 70 ? { name: 'Epic', n: 3, c: '#C084FC' } : rating >= 65 ? { name: 'Rare', n: 2, c: '#8FB0FF' } : { name: 'Common', n: 1, c: '#A9B6D6' };
}

export function Diamonds({ n, color, size = 9 }: { n: number; color: string; size?: number }) {
  return (
    <Svg width={n * (size + 3)} height={size + 2} viewBox={`0 0 ${n * (size + 3)} ${size + 2}`}>
      {Array.from({ length: n }).map((_, i) => (
        <Path key={i} d={`M${i * (size + 3) + size / 2} 1 L${i * (size + 3) + size} ${size / 2 + 1} L${i * (size + 3) + size / 2} ${size + 1} L${i * (size + 3)} ${size / 2 + 1} Z`} fill={color} />
      ))}
    </Svg>
  );
}

// Skill radar: 5 axes, values 0-100. Values are also listed in the accessibility label and as text.
export function Radar({ values, labels, size = 250 }: { values: readonly number[]; labels: readonly string[]; size?: number }) {
  const c = size / 2;
  const r = size * 0.32;
  const n = values.length;
  const pt = (i: number, k: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return `${c + Math.cos(a) * r * k},${c + Math.sin(a) * r * k}`;
  };
  const ring = (k: number) => Array.from({ length: n }, (_, i) => pt(i, k)).join(' ');
  const shape = values.map((v, i) => pt(i, v / 100)).join(' ');
  return (
    <Svg width="100%" height={size} viewBox={`0 0 ${size} ${size}`} accessibilityRole="image" accessibilityLabel={`Skills: ${labels.map((l, i) => `${l} ${values[i]}`).join(', ')}`}>
      {[0.33, 0.66, 1].map((k) => <Polygon key={k} points={ring(k)} fill="none" stroke="#2A3766" strokeWidth="1" />)}
      {values.map((_, i) => <Path key={i} d={`M${c} ${c} L${pt(i, 1).replace(',', ' ')}`} stroke="#2A3766" strokeWidth="1" />)}
      <Polygon points={shape} fill="#8FB0FF" fillOpacity="0.28" stroke="#8FB0FF" strokeWidth="2.5" strokeLinejoin="round" />
      {values.map((v, i) => {
        const [x, y] = pt(i, 1.28).split(',').map(Number);
        return (
          <SvgText key={labels[i]} x={x} y={y - 2} fontSize="11" fontWeight="800" fill="#A9B6D6" textAnchor="middle">{labels[i]}</SvgText>
        );
      })}
      {values.map((v, i) => {
        const [x, y] = pt(i, 1.28).split(',').map(Number);
        return <SvgText key={`v${i}`} x={x} y={y + 12} fontSize="13" fontWeight="900" fill="#F4F7FF" textAnchor="middle">{v}</SvgText>;
      })}
    </Svg>
  );
}
