import { useState } from 'react';
import { Pressable, Text, TextStyle, View } from 'react-native';
import { plateShape } from '@/components/ui/Plate';
import Svg, { ClipPath, Defs, G, Image as SvgImage, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';


const H = 70;
const BATTER = require('../../assets/batter.png');

// Plain solid-colour text, no gradient or shadow.
const TITLE: TextStyle = { color: '#F7F9FB' };
const SUB: TextStyle = { color: '#55BDF2' };
const BIG: TextStyle = { color: '#FFFFFF' };

// Broadcast-style stat plate: cut-corner shape, light streaks, art area, title, divider, big number.
// Art: src/assets/batter.png (user-supplied illustration; licence/provenance to be confirmed and recorded).
export function SquadStrengthCard({ value, onPress }: { value: number; onPress: () => void }) {
  const [box, setBox] = useState({ w: 358, h: H });
  const { w, h } = box;
  const shape = plateShape(w, h);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Squad strength ${value} out of 100. Average rating of your playing XI`}
      onLayout={(e) => setBox({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}
      style={{ minHeight: H }}
    >
      <Svg width={w} height={h} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="sqFill" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1A1F33" />
            <Stop offset="0.45" stopColor="#14161F" />
            <Stop offset="1" stopColor="#101219" />
          </LinearGradient>
          <ClipPath id="sqClip"><Polygon points={shape} /></ClipPath>
          <LinearGradient id="sqFade" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#14161F" stopOpacity="0" />
            <Stop offset="0.25" stopColor="#14161F" stopOpacity="0.12" />
            <Stop offset="0.5" stopColor="#14161F" stopOpacity="0.4" />
            <Stop offset="0.75" stopColor="#14161F" stopOpacity="0.78" />
            <Stop offset="1" stopColor="#14161F" stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Polygon points={shape} fill="url(#sqFill)" />
        <G clipPath="url(#sqClip)">
          {/* Batter illustration (src/assets/batter.png): whole figure kept in frame, soft fade into the plate on the right. */}
          <SvgImage href={BATTER} x={-23} y={-6} width={180} height={90} preserveAspectRatio="xMidYMid slice" />
          <Rect x="84" y="0" width="74" height={h} fill="url(#sqFade)" />
        </G>
        <Polygon points={shape} fill="none" stroke="#2E78A8" strokeWidth="1" strokeLinejoin="round" />
      </Svg>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 124, paddingRight: 6, paddingVertical: 8 }}>
        <View style={{ flex: 1, gap: 1, paddingRight: 10 }}>
          <Text style={[{ fontSize: 19, lineHeight: 23, fontFamily: 'Roboto_700Bold' }, TITLE]}>Squad strength</Text>
          <Text style={[{ fontSize: 13.5, lineHeight: 18, fontFamily: 'Roboto_400Regular' }, SUB]}>Average XI rating</Text>
        </View>
        <View style={{ width: 1, alignSelf: 'stretch', marginVertical: 8, backgroundColor: 'rgba(120,170,210,0.45)' }} />
        <View style={{ width: 80, alignItems: 'center' }}>
          <Text style={[{ fontSize: 28, lineHeight: 32, fontFamily: 'Roboto_700Bold', fontVariant: ['tabular-nums'] }, BIG]}>{value}</Text>
          <Text style={[{ fontSize: 13, lineHeight: 15, fontFamily: 'Roboto_700Bold' }, SUB]}>OVERALL</Text>
        </View>
      </View>
    </Pressable>
  );
}
