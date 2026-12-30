// Boundary design tokens (provisional brand). Dark navy, restrained green action, amber for live.
export const color = {
  bg: '#0B1220',
  surface: '#111B2E',
  surfaceRaised: '#172540',
  border: '#24344F',
  text: '#F2F5FA',
  textMuted: '#A3B1C9',
  textFaint: '#7586A3',
  action: '#34D399',
  actionText: '#06281C',
  live: '#FBBF24',
  liveText: '#2B1D00',
  danger: '#F87171',
  info: '#60A5FA',
  credits: '#A78BFA',
  coins: '#FBBF24',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const type = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '500' as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
  score: { fontSize: 40, lineHeight: 44, fontWeight: '800' as const, fontVariant: ['tabular-nums' as const] },
  num: { fontSize: 16, lineHeight: 22, fontWeight: '700' as const, fontVariant: ['tabular-nums' as const] },
} as const;
export const MIN_TARGET = 48;
