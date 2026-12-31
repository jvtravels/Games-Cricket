// Boundary design tokens, Floodlight: ink base, cobalt action, coral red for live only, amber for Coins and seams. No green.
export const color = {
  bg: '#0B0C12',
  surface: '#14161F',
  surfaceRaised: '#1A1F33',
  border: '#262B40',
  text: '#F2F4FA',
  textMuted: '#9AA1B8',
  textFaint: '#8A91AB',
  action: '#3D63F5',
  actionText: '#FFFFFF',
  live: '#D93A26',
  liveText: '#FFFFFF',
  danger: '#FF8A78',
  info: '#8FB0FF',
  credits: '#8FB0FF',
  coins: '#FFB020',
  // Atmosphere (backdrops and glows only, never text).
  glowTop: '#1B2557',
  actionDeep: '#233A9E',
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

// Home design language, shared by every screen: cut-corner navy plates, cyan accents, Roboto text, Barlow Condensed italic headings, golden CTA.
export const ui = {
  plateFrom: '#1A1F33',
  plateMid: '#14161F',
  plateTo: '#101219',
  plateLine: '#262B40',
  divider: 'rgba(255,176,32,0.5)',
  cyan: '#3D63F5',
  cyanText: '#8FB0FF',
  title: '#F2F4FA',
  chevron: '#9AA1B8',
  cta: '#3D63F5',
  ctaDeep: '#233A9E',
  ink: '#0B0C12',
  onCta: '#FFFFFF',
  rule: 'rgba(143,176,255,0.3)',
  danger: '#FF8A78',
} as const;
export const font = {
  heading: 'BarlowCondensed_800ExtraBold_Italic',
  display: 'BarlowCondensed_900Black_Italic',
  bold: 'Roboto_700Bold',
  regular: 'Roboto_400Regular',
  semibold: 'Roboto_600SemiBold',
} as const;
