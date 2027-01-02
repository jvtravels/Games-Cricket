import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Plate } from '@/components/ui/Plate';

const CYAN = '#8FB0FF';

function Trophy() {
  return (
    <Svg width={27} height={27} viewBox="0 0 24 24">
      <Path d="M7 3h10v5a5 5 0 0 1-10 0V3z" fill="#E4EDF4" />
      <Path d="M7 5H3.5v1.5A3.5 3.5 0 0 0 7 10M17 5h3.5v1.5A3.5 3.5 0 0 1 17 10" fill="none" stroke="#E4EDF4" strokeWidth="1.6" />
      <Path d="M10.5 13h3v4h-3zM8 18.5h8V21H8z" fill="#E4EDF4" />
    </Svg>
  );
}

// League row: trophy, divider, name and stage, divider, standing and progress bar. Shows only data the caller has.
export function LeagueCard({ title, sub, stat, statSub, progress, onPress, label, id }: { title: string; sub: string; stat?: string; statSub?: string; progress?: number; onPress: () => void; label: string; id: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Plate id={id} minHeight={54}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 22, paddingRight: 14, paddingVertical: 6 }}>
          <Trophy />
          <View style={{ width: 1, alignSelf: 'stretch', marginVertical: 2, marginHorizontal: 10, backgroundColor: 'rgba(89,193,244,0.35)' }} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: '#F7F9FB', fontSize: 16, lineHeight: 19, fontFamily: 'Roboto_700Bold' }}>{title}</Text>
            <Text numberOfLines={1} style={{ color: '#55BDF2', fontSize: 13, lineHeight: 16, fontFamily: 'Roboto_400Regular' }}>{sub}</Text>
          </View>
          {stat ? (
            <>
              <View style={{ width: 1, alignSelf: 'stretch', marginVertical: 2, marginLeft: 6, marginRight: 10, backgroundColor: 'rgba(89,193,244,0.35)' }} />
              <View style={{ width: 70 }}>
                <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 16, lineHeight: 19, fontFamily: 'Roboto_700Bold', fontVariant: ['tabular-nums'] }}>{stat}</Text>
                {statSub ? <Text numberOfLines={1} style={{ color: '#55BDF2', fontSize: 12.5, lineHeight: 16, fontFamily: 'Roboto_700Bold' }}>{statSub}</Text> : null}
              </View>
            </>
          ) : null}
          {/* Fixed-width slot so the bar (or chevron) lines up across cards */}
          <View style={{ width: 52, marginLeft: 4, alignItems: progress !== undefined ? 'flex-start' : 'flex-end', justifyContent: 'center' }}>
            {progress !== undefined ? (
              <View style={{ width: 48, height: 9, backgroundColor: '#35607F', transform: [{ skewX: '-20deg' }] }}>
                <View style={{ width: `${Math.round(Math.min(Math.max(progress, 0), 1) * 100)}%`, height: 9, backgroundColor: CYAN }} />
              </View>
            ) : (
              <Text style={{ color: '#8FA6B8', fontSize: 22 }}>›</Text>
            )}
          </View>
        </View>
      </Plate>
    </Pressable>
  );
}
