import { Image, Platform, View } from 'react-native';

const HERO_IMG = require('../../assets/stadium-hero.jpg');

// Stadium photo with soft top and bottom darkening; the bottom fades fully into the page background so there is no seam.
const shade = (angle: string, stops: string) => Platform.OS === 'web' ? ({ backgroundImage: `linear-gradient(${angle}, ${stops})` } as object) : ({ experimental_backgroundImage: `linear-gradient(${angle}, ${stops})` } as object);
export function HeroBackdrop({ height }: { height: number }) {
  return (
    <View style={{ width: '100%', height, overflow: 'hidden', backgroundColor: '#050B1E' }} accessible accessibilityRole="image" accessibilityLabel="Floodlit cricket stadium at night">
      <Image source={HERO_IMG} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
      <View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: height * 0.42 }, shade('180deg', 'rgba(3,8,22,0.6) 0%, rgba(3,8,22,0) 100%')]} />
      <View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.42 }, shade('180deg', 'rgba(6,22,35,0) 0%, rgba(6,22,35,0.35) 35%, rgba(6,22,35,0.75) 70%, rgba(6,22,35,1) 100%')]} />
    </View>
  );
}
