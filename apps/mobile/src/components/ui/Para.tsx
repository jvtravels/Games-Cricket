import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';

import { ui } from '@/theme/tokens';

// Parallelogram plate leaning "/" (top edge shifted right by `slant`). Used for search, filters and small controls.
export function Para({ children, height = 44, slant = 10, style, id = 'para' }: { children?: React.ReactNode; height?: number; slant?: number; style?: StyleProp<ViewStyle>; id?: string }) {
  const [w, setW] = useState(150);
  const pts = `${slant},1 ${w - 1},1 ${w - slant},${height - 1} 1,${height - 1}`;
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={[{ height, justifyContent: 'center' }, style]}>
      <Svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id={`${id}F`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={ui.plateFrom} />
            <Stop offset="0.5" stopColor={ui.plateMid} />
            <Stop offset="1" stopColor={ui.plateTo} />
          </LinearGradient>
        </Defs>
        <Polygon points={pts} fill={`url(#${id}F)`} stroke={ui.plateLine} strokeWidth={1} strokeLinejoin="round" />
      </Svg>
      {children}
    </View>
  );
}
