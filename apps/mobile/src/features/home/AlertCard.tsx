import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Plate } from '@/components/ui/Plate';
import { color } from '@/theme/tokens';

const ICON = '#E4EDF4';
export type AlertKind = 'lineup' | 'bid' | 'league';

function Icon({ kind }: { kind: AlertKind }) {
  if (kind === 'lineup') {
    return (
      <Svg width={30} height={30} viewBox="0 0 24 24">
        <Circle cx="12" cy="8" r="3.4" fill={ICON} />
        <Path d="M5.5 19c0-3.6 2.8-6 6.5-6s6.5 2.4 6.5 6z" fill={ICON} />
        <Circle cx="5" cy="9.5" r="2.2" fill={ICON} />
        <Circle cx="19" cy="9.5" r="2.2" fill={ICON} />
        <Path d="M1.5 17c0-2.4 1.5-4 3.5-4 .5 0 1 .1 1.4.3-1 1.1-1.6 2.5-1.8 3.7zM22.5 17c0-2.4-1.5-4-3.5-4-.5 0-1 .1-1.4.3 1 1.1 1.6 2.5 1.8 3.7z" fill={ICON} />
      </Svg>
    );
  }
  if (kind === 'bid') {
    return (
      <Svg width={30} height={30} viewBox="0 0 24 24">
        <Rect x="3" y="3.5" width="9" height="5" rx="1" fill={ICON} transform="rotate(35 7.5 6)" />
        <Path d="M10.5 10.5l9 8" stroke={ICON} strokeWidth="2.2" strokeLinecap="round" />
        <Rect x="2.5" y="20" width="10" height="2" fill={ICON} />
      </Svg>
    );
  }
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24">
      <Path d="M7 3h10v5a5 5 0 0 1-10 0V3z" fill={ICON} />
      <Path d="M7 5H3.5v1.5A3.5 3.5 0 0 0 7 10M17 5h3.5v1.5A3.5 3.5 0 0 1 17 10" fill="none" stroke={ICON} strokeWidth="1.6" />
      <Path d="M10.5 13h3v4h-3zM8 18.5h8V21H8z" fill={ICON} />
    </Svg>
  );
}

// Attention row: icon, divider, title and action line, red slanted "!" badge, chevron.
export function AlertCard({ kind, title, sub, onPress, id }: { kind: AlertKind; title: string; sub: string; onPress: () => void; id: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`}>
      <Plate id={id} minHeight={54}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 14, paddingVertical: 6 }}>
          <Icon kind={kind} />
          <View style={{ width: 1, alignSelf: 'stretch', marginVertical: 2, marginHorizontal: 12, backgroundColor: 'rgba(89,193,244,0.35)' }} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: '#F7F9FB', fontSize: 17, lineHeight: 20, fontFamily: 'Roboto_700Bold' }}>{title}</Text>
            <Text numberOfLines={1} style={{ color: '#55BDF2', fontSize: 13, lineHeight: 16, fontFamily: 'Roboto_400Regular' }}>{sub}</Text>
          </View>
          <View style={{ width: 26, height: 22, backgroundColor: color.danger, alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-20deg' }] }}>
            <Text style={{ color: '#2A0007', fontSize: 14, fontFamily: 'Roboto_700Bold', transform: [{ skewX: '20deg' }] }}>!</Text>
          </View>
          <Text style={{ color: '#C9D8E4', fontSize: 22, marginLeft: 10 }}>›</Text>
        </View>
      </Plate>
    </Pressable>
  );
}
