import { Platform, ViewStyle } from 'react-native';

// Global app background token: deep midnight navy, very subtle vertical gradient, 2% grain.
export const BG_TOP = '#061623';
export const BG_MAIN = '#0B0C12';
export const BG_BOTTOM = '#04141E';
const GRADIENT = `linear-gradient(180deg, ${BG_TOP} 0%, ${BG_MAIN} 50%, ${BG_BOTTOM} 100%)`;

// Fine noise tile at 2% opacity. Web/canvas only: native has no CSS background layers, so it gets the gradient alone.
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.02'/%3E%3C/svg%3E")`;

// Spread into a screen root: { flex: 1, ...screenBackground }. Non-interactive; it is only a background.
export const screenBackground = (Platform.OS === 'web'
  ? { backgroundColor: BG_MAIN, backgroundImage: `${GRAIN}, ${GRADIENT}` }
  : { backgroundColor: BG_MAIN, experimental_backgroundImage: GRADIENT }) as ViewStyle;
