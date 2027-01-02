import { Platform, Text, TextStyle } from 'react-native';

// Reusable section heading: silver-white metallic text with a slight bevel and a soft navy shadow.
// Use for section headings only (not body text, buttons, tab labels, stats or card titles).
// Web/canvas: vertical gradient clipped to the glyphs. Native: no text gradient without extra native
// packages, so it uses the mid silver tone with a dark lower edge. Pass size/family via `style`.
export const SECTION_GRADIENT = 'linear-gradient(180deg, #FFFFFF 0%, #F5F8FC 50%, #CBDCE8 100%)';

const web = {
  backgroundImage: SECTION_GRADIENT,
  backgroundClip: 'text',
  WebkitBackgroundClip: 'text',
  color: 'transparent',
  // Upper-edge highlight, thin dark lower edge, soft 1px navy drop shadow.
  filter: 'drop-shadow(0 -0.5px 0 rgba(255,255,255,0.35)) drop-shadow(0 1px 0 rgba(3,8,24,0.85)) drop-shadow(0 1px 1px rgba(5,12,40,0.6))',
} as unknown as TextStyle;

const native: TextStyle = {
  color: '#F5F8FC',
  textShadowColor: 'rgba(5,12,40,0.8)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 1,
};

export const sectionHeadingStyle: TextStyle = {
  fontWeight: '900',
  letterSpacing: 0.5,
  textTransform: 'uppercase',
  ...(Platform.OS === 'web' ? web : native),
};

export function SectionHeading({ children, style }: { children: string; style?: TextStyle }) {
  return (
    <Text accessibilityRole="header" style={[sectionHeadingStyle, style]}>
      {children}
    </Text>
  );
}
