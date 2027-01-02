import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Line, Stop } from 'react-native-svg';

// Cut-corner plate shared by Home cards: left edge slants in at the top, small chamfers at top-right and bottom-left.
// Inset by 1px so the outline is not clipped by the SVG edge.
export function plateShape(w: number, h: number) {
  return `22,1 ${w - 9},1 ${w - 1},10 ${w - 8},${h - 1} 9,${h - 1} 1,${h - 10}`;
}

export function Plate({ children, tone, minHeight = 64, style, id = 'plate' }: { children: React.ReactNode; tone?: string; minHeight?: number; style?: StyleProp<ViewStyle>; id?: string }) {
  const [size, setSize] = useState({ w: 358, h: minHeight });
  const shape = plateShape(size.w, size.h);
  return (
    <View onLayout={(e) => setSize({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })} style={[{ minHeight, justifyContent: 'center' }, style]}>
      <Svg width={size.w} height={size.h} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id={`${id}Fill`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1A1F33" />
            <Stop offset="0.45" stopColor="#14161F" />
            <Stop offset="1" stopColor="#101219" />
          </LinearGradient>
        </Defs>
        <Polygon points={shape} fill={`url(#${id}Fill)`} stroke="#2E78A8" strokeWidth="1" strokeLinejoin="round" />
        {tone ? <Line x1="22" y1="1" x2="1" y2={size.h - 10} stroke={tone} strokeWidth="2" strokeLinecap="butt" /> : null}
      </Svg>
      {children}
    </View>
  );
}
