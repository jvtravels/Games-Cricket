import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';

// Original vector art only: no real athlete, club, league or licensed artwork.
// Meaning never depends on colour alone: every icon has a distinct shape.

export function CoinIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Coins" accessibilityRole="image">
      <Defs>
        <LinearGradient id="coinG" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFE9A3" />
          <Stop offset="0.55" stopColor="#FFB020" />
          <Stop offset="1" stopColor="#D99A1E" />
        </LinearGradient>
      </Defs>
      <Circle cx="12" cy="12" r="11" fill="#9A6A0B" />
      <Circle cx="12" cy="11.4" r="10.2" fill="url(#coinG)" />
      <Circle cx="12" cy="11.4" r="7.4" fill="none" stroke="#B57A10" strokeWidth="1.4" />
      <Path d="M12 7.4 L13.2 10.2 L16.2 10.4 L13.9 12.3 L14.7 15.2 L12 13.6 L9.3 15.2 L10.1 12.3 L7.8 10.4 L10.8 10.2 Z" fill="#B57A10" />
    </Svg>
  );
}

export function RupeeIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Rupees" accessibilityRole="image">
      <Defs>
        <LinearGradient id="rupG" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#D9C6FF" />
          <Stop offset="1" stopColor="#7C4DEB" />
        </LinearGradient>
      </Defs>
      <Circle cx="12" cy="12" r="11" fill="#4A2AA8" />
      <Circle cx="12" cy="11.5" r="10" fill="url(#rupG)" />
      <Circle cx="12" cy="11.5" r="7.8" fill="none" stroke="#4A2AA8" strokeOpacity="0.5" strokeWidth="1" />
      <SvgText x="12" y="16.4" fontSize="13" fontWeight="900" fill="#2B1470" textAnchor="middle">₹</SvgText>
    </Svg>
  );
}

export function LockIcon({ size = 16, tone = '#A9B6D6' }: { size?: number; tone?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Reserved" accessibilityRole="image">
      <Path d="M7 10 V7.5 a5 5 0 0 1 10 0 V10" fill="none" stroke={tone} strokeWidth="2.4" strokeLinecap="round" />
      <Rect x="4.5" y="10" width="15" height="11" rx="3" fill={tone} />
    </Svg>
  );
}

export type TabName = 'Home' | 'Market' | 'Squad' | 'Leagues' | 'Club';

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

const star = (cx: number, cy: number, ro: number, ri: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? ri : ro;
    const a = (-90 + i * 36) * (Math.PI / 180);
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

// Icon art in a 24 grid. Solid, angular silhouettes. One overhead light: lighter top, darker bottom,
// plus a short dark contact shadow below. Used with a gradient fill (`fill`) so every part shares the light.
function TabShapes({ name, fill, stroke }: { name: TabName; fill: string; stroke: string }) {
  switch (name) {
    case 'Home':
      return <Path fill={fill} fillRule="evenodd" d="M12 2.4 L23 11.6 H20.4 V21.4 H3.6 V11.6 H1 Z M10 21.4 V14.2 H14 V21.4 Z" />;
    case 'Market':
      return (
        <G fill={fill}>
          <Path d="M5.5 3 H8.5 V14 H11.8 L7 21 L2.2 14 H5.5 Z" />
          <Path d="M15.5 21 H18.5 V10 H21.8 L17 3 L12.2 10 H15.5 Z" />
        </G>
      );
    case 'Squad':
      return (
        <G fill={fill}>
          <Circle cx="12" cy="7" r="3.5" />
          <Path d="M5.9 21 C5.9 16 8.4 13.2 12 13.2 C15.6 13.2 18.1 16 18.1 21 Z" />
          <Circle cx="4.4" cy="9.8" r="2.3" />
          <Path d="M0.8 19 V16.8 C0.8 15 2.3 13.6 4.2 13.6 C4.6 13.6 4.9 13.65 5.2 13.75 C4.3 15.1 4 16.9 4.1 19 Z" />
          <Circle cx="19.6" cy="9.8" r="2.3" />
          <Path d="M23.2 19 V16.8 C23.2 15 21.7 13.6 19.8 13.6 C19.4 13.6 19.1 13.65 18.8 13.75 C19.7 15.1 20 16.9 19.9 19 Z" />
        </G>
      );
    case 'Leagues':
      return (
        <G>
          <Path fill={fill} d="M6 2.8 H18 V8.6 C18 12.2 15.6 14.4 12.9 15 V17.6 H15.6 L16.9 20.8 H7.1 L8.4 17.6 H11.1 V15 C8.4 14.4 6 12.2 6 8.6 Z" />
          <Path fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="butt" d="M6 4.6 H3.3 C3.3 8.6 4.8 10.4 7.2 11 M18 4.6 H20.7 C20.7 8.6 19.2 10.4 16.8 11" />
        </G>
      );
    case 'Club':
      return (
        <G fill={fill}>
          <Path fillRule="evenodd" d="M12 2 L21 5 V12 C21 17 17 20.4 12 22.4 C7 20.4 3 17 3 12 V5 Z M12 4.3 L19 6.6 V12 C19 15.9 16 18.6 12 20.2 C8 18.6 5 15.9 5 12 V6.6 Z" />
          <Polygon points={star(12, 12.3, 4.6, 1.9)} />
        </G>
      );
  }
}

export function TabGlyph({ name, color, size = 24 }: { name: TabName; color: string; size?: number }) {
  const id = `tg${name}${color.slice(1)}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={shade(color, 0.28)} />
          <Stop offset="0.45" stopColor={color} />
          <Stop offset="1" stopColor={shade(color, -0.22)} />
        </LinearGradient>
      </Defs>
      <G transform="translate(0 0.7)" opacity={0.4}>
        <TabShapes name={name} fill="#000000" stroke="#000000" />
      </G>
      <TabShapes name={name} fill={`url(#${id})`} stroke={color} />
    </Svg>
  );
}

export type Role = 'Opening bat' | 'Batter' | 'Pace bowler' | 'Spinner' | 'Keeper-bat' | 'All-rounder' | 'Bowler';

// Role chip: distinct shape per role (bat, ball, gloves, both) plus a text label next to it.
export function RoleIcon({ role, size = 22, tone = '#A9B6D6' }: { role: string; size?: number; tone?: string }) {
  const bowl = /bowl|spin|pace/i.test(role);
  const keep = /keep/i.test(role);
  const all = /all/i.test(role);
  const p = { fill: 'none', stroke: tone, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityRole="image" accessibilityLabel={role}>
      {all ? (
        <G {...p}>
          <Path d="M5 19 L11 13 M9 9 L13 13 L8 18 L4 14 Z" transform="translate(-1 0)" />
          <Circle cx="17" cy="7" r="3.2" fill={tone} stroke="none" />
        </G>
      ) : keep ? (
        <G {...p}>
          <Path d="M7 20 V12 a2 2 0 0 1 4 0 V9 a2 2 0 0 1 4 0 V12 a2 2 0 0 1 4 0 V16 c0 3 -2 4.5 -5 4.5 H12 c-3 0 -5 -1 -5 -0.5 Z" />
        </G>
      ) : bowl ? (
        <G>
          <Circle cx="12" cy="12" r="8" fill={tone} />
          <Path d="M6 8 Q12 12 6 16 M18 8 Q12 12 18 16" fill="none" stroke="#14161F" strokeWidth="1.6" strokeLinecap="round" />
        </G>
      ) : (
        <G {...p}>
          <Path d="M5 19 L12 12 M10 8 L16 14 L10.5 19.5 L4.5 13.5 Z" transform="translate(2 -3)" />
        </G>
      )}
    </Svg>
  );
}

// Rating badge: hex shape, tier shown by outline weight + the number itself.
export function RatingBadge({ value, size = 40 }: { value: number; size?: number }) {
  const tier = value >= 80 ? { c: '#FFB020', t: 'Elite' } : value >= 70 ? { c: '#3D63F5', t: 'Strong' } : value >= 60 ? { c: '#8FB0FF', t: 'Solid' } : { c: '#A9B6D6', t: 'Fringe' };
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityRole="image" accessibilityLabel={`Rating ${value}, ${tier.t}`}>
      <Path d="M20 2 L35 10.5 V29.5 L20 38 L5 29.5 V10.5 Z" fill="#14161F" stroke={tier.c} strokeWidth={value >= 70 ? 3 : 2} strokeLinejoin="round" />
      <SvgText x="20" y="25.5" fontSize="15" fontWeight="800" fill="#F4F7FF" textAnchor="middle">{value}</SvgText>
    </Svg>
  );
}

// Procedural crest from a club name: original shield, colours/initials derived from the string.
export function Crest({ name, size = 56 }: { name: string; size?: number }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  const a = `hsl(${hue} 70% 55%)`;
  const b = `hsl(${(hue + 40) % 360} 75% 30%)`;
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56" accessibilityRole="image" accessibilityLabel={`${name} crest`}>
      <Defs>
        <LinearGradient id={`cr${h}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={a} />
          <Stop offset="1" stopColor={b} />
        </LinearGradient>
      </Defs>
      <Path d="M28 3 L50 10 V28 c0 12 -9 20 -22 25 C15 48 6 40 6 28 V10 Z" fill={`url(#cr${h})`} stroke="#F4F7FF" strokeOpacity="0.85" strokeWidth="2" strokeLinejoin="round" />
      <Path d="M28 3 L50 10 V20 C40 17 16 17 6 20 V10 Z" fill="#FFFFFF" fillOpacity="0.14" />
      <SvgText x="28" y="35" fontSize="19" fontWeight="900" fill="#FFFFFF" textAnchor="middle">{initials}</SvgText>
    </Svg>
  );
}

export type GlyphName = 'back' | 'check' | 'alert' | 'clock' | 'info' | 'bell' | 'plus' | 'settings' | 'share' | 'search' | 'chevron' | 'cloudOff' | 'swap' | 'up' | 'down' | 'shield' | 'trophy' | 'user' | 'whistle' | 'ball';

// Utility glyphs: each state has a distinct shape so meaning never relies on colour alone.
export function Glyph({ name, color = '#F4F7FF', size = 22 }: { name: GlyphName; color?: string; size?: number }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'back' && <Path {...p} d="M15 5 L8 12 L15 19" />}
      {name === 'chevron' && <Path {...p} d="M9 5 L16 12 L9 19" />}
      {name === 'check' && <Path {...p} d="M4.5 12.5 L10 18 L19.5 6.5" />}
      {name === 'alert' && <G {...p}><Path d="M12 3.5 L21.5 20 H2.5 Z" /><Path d="M12 10 V14.5 M12 17.4 V17.5" /></G>}
      {name === 'clock' && <G {...p}><Circle cx="12" cy="12" r="9" /><Path d="M12 7 V12 L15.5 14" /></G>}
      {name === 'info' && <G {...p}><Circle cx="12" cy="12" r="9" /><Path d="M12 11 V16.5 M12 7.6 V7.7" /></G>}
      {name === 'bell' && <G {...p}><Path d="M6 17 V11 a6 6 0 0 1 12 0 V17 L19.5 18.5 H4.5 Z" /><Path d="M10 21 H14" /></G>}
      {name === 'plus' && <Path {...p} d="M12 4.5 V19.5 M4.5 12 H19.5" />}
      {name === 'settings' && <G {...p}><Circle cx="12" cy="12" r="3.2" /><Path d="M12 2.8 V5.5 M12 18.5 V21.2 M2.8 12 H5.5 M18.5 12 H21.2 M5.5 5.5 L7.4 7.4 M16.6 16.6 L18.5 18.5 M18.5 5.5 L16.6 7.4 M7.4 16.6 L5.5 18.5" /></G>}
      {name === 'share' && <G {...p}><Circle cx="6" cy="12" r="2.6" /><Circle cx="18" cy="6" r="2.6" /><Circle cx="18" cy="18" r="2.6" /><Path d="M8.3 10.8 L15.7 7.2 M8.3 13.2 L15.7 16.8" /></G>}
      {name === 'search' && <G {...p}><Circle cx="10.5" cy="10.5" r="6.5" /><Path d="M15.5 15.5 L20.5 20.5" /></G>}
      {name === 'cloudOff' && <G {...p}><Path d="M7 18.5 H17.5 a3.8 3.8 0 0 0 0.6 -7.5 A6 6 0 0 0 7 9.5 a4.5 4.5 0 0 0 0 9 Z" /><Path d="M3.5 3.5 L20.5 20.5" /></G>}
      {name === 'swap' && <Path {...p} d="M4 8 H19 M15.5 4.5 L19 8 L15.5 11.5 M20 16 H5 M8.5 12.5 L5 16 L8.5 19.5" />}
      {name === 'up' && <Path {...p} d="M5 15 L12 8 L19 15" />}
      {name === 'down' && <Path {...p} d="M5 9 L12 16 L19 9" />}
      {name === 'shield' && <Path {...p} d="M12 3 L19.5 6 V12 c0 4.5 -3.2 7.6 -7.5 9 c-4.3 -1.4 -7.5 -4.5 -7.5 -9 V6 Z" />}
      {name === 'trophy' && <Path {...p} d="M7 4 H17 V10 a5 5 0 0 1 -10 0 Z M7 6 H4 a3 3 0 0 0 3 4.5 M17 6 H20 a3 3 0 0 1 -3 4.5 M12 15 V19 M8 20 H16" />}
      {name === 'user' && <G {...p}><Circle cx="12" cy="8" r="3.6" /><Path d="M4.5 20.5 a7.5 7.5 0 0 1 15 0" /></G>}
      {name === 'whistle' && <G {...p}><Circle cx="9" cy="14" r="5.5" /><Path d="M14 11.5 L21 8.5 V12 H14.6" /></G>}
      {name === 'ball' && <G {...p}><Circle cx="12" cy="12" r="8.5" /><Path d="M6 7 Q12 12 6 17 M18 7 Q12 12 18 17" /></G>}
    </Svg>
  );
}
