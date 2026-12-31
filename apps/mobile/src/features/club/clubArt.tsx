import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';

// Original vector illustrations for the Club tab (no real club, kit or trophy artwork). Decorative: hidden from screen readers.
const hide = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

export function Jersey({ size = 120, uid = 'j' }: { size?: number; uid?: string }) {
  return (
    <Svg width={size} height={size * 1.05} viewBox="0 0 120 126" {...hide}>
      <Defs>
        <LinearGradient id={`${uid}B`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#1B3A66" /><Stop offset="1" stopColor="#0B1F3B" /></LinearGradient>
      </Defs>
      <Path d="M40 8 L52 4 L60 14 L68 4 L80 8 L112 26 L104 50 L88 44 L88 118 Q60 124 32 118 L32 44 L16 50 L8 26 Z" fill={`url(#${uid}B)`} stroke="#0A1830" strokeWidth="1.5" strokeLinejoin="round" />
      <Path d="M32 70 L88 36 L88 58 L32 92 Z" fill="#3D63F5" opacity="0.9" />
      <Path d="M32 96 L88 62 L88 70 L32 104 Z" fill="#3D63F5" opacity="0.55" />
      <Path d="M52 4 L60 14 L68 4 L74 10 L60 28 L46 10 Z" fill="#14161F" stroke="#3D63F5" strokeWidth="1.6" strokeLinejoin="round" />
      <Path d="M8 26 L16 50 L24 46 L18 24 Z" fill="#3D63F5" opacity="0.85" />
      <Path d="M112 26 L104 50 L96 46 L102 24 Z" fill="#3D63F5" opacity="0.85" />
    </Svg>
  );
}

export function Ticket({ size = 84 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.7} viewBox="0 0 84 58" {...hide}>
      <Defs><LinearGradient id="tkG" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#7FD3FF" /><Stop offset="1" stopColor="#2C86C9" /></LinearGradient></Defs>
      <G transform="rotate(-14 42 29)">
        <Path d="M8 12 H76 V24 a5 5 0 0 0 0 10 V46 H8 V34 a5 5 0 0 0 0 -10 Z" fill="url(#tkG)" stroke="#D9F1FF" strokeWidth="1.5" strokeLinejoin="round" />
        <Rect x="16" y="19" width="52" height="21" rx="2" fill="none" stroke="#E8F7FF" strokeWidth="1.2" opacity="0.8" />
        <SvgText x="42" y="36" fontSize="17" fontWeight="900" fontStyle="italic" fill="#EAF8FF" textAnchor="middle">₹</SvgText>
      </G>
    </Svg>
  );
}

export function GoldCoin({ size = 66 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 66 66" {...hide}>
      <Defs><LinearGradient id="gcG" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFE99A" /><Stop offset="0.5" stopColor="#F2B928" /><Stop offset="1" stopColor="#B77A0C" /></LinearGradient></Defs>
      <Circle cx="33" cy="34" r="31" fill="#8A5A08" />
      <Circle cx="33" cy="32" r="30" fill="url(#gcG)" />
      <Circle cx="33" cy="32" r="23" fill="none" stroke="#B57A10" strokeWidth="2" />
      <Path d="M33 15 L38 27 L51 28 L41 36 L44.5 49 L33 42 L21.5 49 L25 36 L15 28 L28 27 Z" fill="#B57A10" opacity="0.85" />
    </Svg>
  );
}

export function Trophy({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" {...hide}>
      <Defs><LinearGradient id="trG" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFE58A" /><Stop offset="0.55" stopColor="#E9AE1E" /><Stop offset="1" stopColor="#A86F0A" /></LinearGradient></Defs>
      <Path d="M24 14 H12 Q12 40 32 44 M72 14 H84 Q84 40 64 44" fill="none" stroke="url(#trG)" strokeWidth="6" strokeLinecap="round" />
      <Path d="M24 8 H72 V34 Q72 54 48 58 Q24 54 24 34 Z" fill="url(#trG)" stroke="#8A5A08" strokeWidth="1.5" strokeLinejoin="round" />
      <Path d="M32 12 H40 V36 Q40 48 34 46 Q30 40 30 30 Z" fill="#FFF3B8" opacity="0.5" />
      <Rect x="43" y="58" width="10" height="14" fill="url(#trG)" />
      <Path d="M30 86 L34 72 H62 L66 86 Z" fill="url(#trG)" stroke="#8A5A08" strokeWidth="1.5" strokeLinejoin="round" />
      <Polygon points="40,28 56,28 53,40 43,40" fill="#B57A10" opacity="0.55" />
    </Svg>
  );
}

export function ShopBag({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56" {...hide}>
      <Defs><LinearGradient id="bgG" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F6CF55" /><Stop offset="1" stopColor="#C58C14" /></LinearGradient></Defs>
      <Path d="M19 20 V14 a9 9 0 0 1 18 0 V20" fill="none" stroke="#C58C14" strokeWidth="3.4" strokeLinecap="round" />
      <Path d="M10 20 H46 L49 50 H7 Z" fill="url(#bgG)" stroke="#8A5A08" strokeWidth="1.5" strokeLinejoin="round" />
      <Path d="M10 20 H46 L47 28 H9 Z" fill="#FFF0A8" opacity="0.35" />
    </Svg>
  );
}

export function Pencil({ color = '#8FB0FF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...hide}>
      <Path d="M4 20 L5 15 L16 4 L20 8 L9 19 Z" fill={color} />
      <Path d="M14 6 L18 10" stroke="#14161F" strokeWidth="1.6" />
    </Svg>
  );
}

export function Silhouette({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56" {...hide}>
      <Defs><LinearGradient id="slG" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#2F78B0" /><Stop offset="1" stopColor="#123B63" /></LinearGradient></Defs>
      <Rect width="56" height="56" fill="url(#slG)" />
      <Circle cx="28" cy="21" r="9" fill="#8FC4EA" />
      <Path d="M8 56 Q10 36 28 34 Q46 36 48 56 Z" fill="#8FC4EA" />
    </Svg>
  );
}
