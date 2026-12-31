import '@/lib/fonts';
import { screenBackground } from '@/theme/background';
import { Pop } from '@/components/ui/motion';
import { haptic } from '@/lib/motion';
import { NOT_BUILT, toast } from '@/lib/toast';
import { Children, isValidElement, ReactNode } from 'react';
import { initialWindowMetrics } from 'react-native-safe-area-context';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle } from 'react-native';

import { Plate as PlateShape } from '@/components/ui/Plate';
import { CoinIcon, LockIcon, RupeeIcon, TabGlyph } from '@/components/ui/icons';
import { formatInr, formatInrSpoken } from '@/lib/money';
import { navigate } from '@/lib/nav';
import { useSession } from '@/lib/session';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { color, font, MIN_TARGET, radius, space, type, ui } from '@/theme/tokens';

export function T({ variant = 'body', muted, style, ...rest }: TextProps & { variant?: keyof typeof type; muted?: boolean }) {
  return <Text {...rest} style={[type[variant], { color: muted ? color.textMuted : color.text }, style]} />;
}

// Standard content card: the cut-corner navy plate used on Home. Padding and gap come from `s.card`.
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <PlateShape minHeight={0} style={[s.card, style]}>{children}</PlateShape>;
}

export function Button({ label, onPress, kind = 'primary', disabled, style, a11y }: { label: string; a11y?: string; onPress?: () => void; kind?: 'primary' | 'secondary'; disabled?: boolean; style?: ViewStyle }) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress ?? (() => toast(NOT_BUILT))}
      style={[s.btn, primary ? s.btnPrimary : s.btnSecondary, disabled && { opacity: 0.45 }, style]}>
      <Text style={[type.body, { fontWeight: '700', color: primary ? ui.onCta : color.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, tone = 'neutral', onPress }: { label: string; tone?: 'neutral' | 'live' | 'action' | 'danger'; onPress?: () => void }) {
  const bg = { neutral: ui.plateMid, live: color.live, action: color.action, danger: color.danger }[tone];
  const fg = tone === 'neutral' ? color.textMuted : color.liveText;
  const body = <Text style={[type.label, { color: fg }]}>{label}</Text>;
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: tone === 'action' }} style={[s.pill, { backgroundColor: bg, minHeight: 36, justifyContent: 'center', paddingHorizontal: 14 }]}>{body}</Pressable>
  ) : (
    <View style={[s.pill, { backgroundColor: bg }]}>{body}</View>
  );
}

export function Balance({ kind, amount, reserved }: { kind: 'purse' | 'coins'; amount: number; reserved?: number }) {
  const c = kind === 'purse' ? color.credits : color.coins;
  const shown = kind === 'purse' ? formatInr(amount) : String(amount);
  const spoken = kind === 'purse' ? formatInrSpoken(amount) : `${amount} coins`;
  return (
    <View style={s.balance} accessible accessibilityLabel={`${kind === 'purse' ? 'Purse' : 'Coins'} ${spoken}${reserved ? `, ${formatInrSpoken(reserved)} reserved` : ''}`}>
      {kind === 'purse' ? <RupeeIcon size={22} /> : <CoinIcon size={22} />}
      <Text style={[type.num, { color: c }]}>{shown}</Text>
      <Text style={[type.label, { color: color.textMuted }]}>{kind === 'purse' ? 'Purse' : 'Coins'}</Text>
      {reserved ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><LockIcon size={13} /><Text style={[type.label, { color: color.textMuted }, { fontVariant: ['tabular-nums'] }]}>{formatInr(reserved)}</Text></View> : null}
    </View>
  );
}

// Persistent resource strip, shown at the top of core screens (not during live decisions).
export function ResourceBar({ purse, reserved, coins }: { purse: number; reserved?: number; coins: number }) {
  return (
    <View style={s.resbar}>
      <Pop k={purse}><Balance kind="purse" amount={purse} reserved={reserved} /></Pop>
      <View style={{ flex: 1 }} />
      <Pop k={coins}><Balance kind="coins" amount={coins} /></Pop>
    </View>
  );
}

// Screen title: slanted accent bars + metallic condensed heading (same language as section titles).
export function Plate({ children, tone = ui.cyan }: { children: string; tone?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ transform: [{ skewX: '-20deg' }], flexDirection: 'row', gap: 3 }}><View style={{ width: 5, height: 28, backgroundColor: tone }} /><View style={{ width: 5, height: 28, backgroundColor: tone }} /></View>
      <SectionHeading style={{ fontSize: 34, lineHeight: 38, fontFamily: font.display }}>{children}</SectionHeading>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

export function Screen({ title, subtitle, right, header, children }: { title: string; subtitle?: string; right?: ReactNode; header?: ReactNode; children: ReactNode }) {
  // The tab bar must stay pinned below the scroll area, not scroll away with the content.
  const all = Children.toArray(children);
  const bar = all.filter((c) => isValidElement(c) && c.type === TabBar);
  const body = all.filter((c) => !(isValidElement(c) && c.type === TabBar));
  const titleRow = !title && !subtitle && !right ? null : (
    <View style={s.header}>
      <View style={{ flex: 1 }}>
        <Plate>{title}</Plate>
        {subtitle ? <T variant="label" muted>{subtitle}</T> : null}
      </View>
      {right}
    </View>
  );
  return (
    <View style={s.screen}>
      {header}
      {/* With the app header present, the page title scrolls with the content so the header stays the only fixed bar. */}
      {header ? null : titleRow}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>{header ? titleRow : null}{body}</ScrollView>
      {bar}
    </View>
  );
}

const TAB_ROUTES = { Home: '/', Market: '/market', Squad: '/squad', Leagues: '/leagues', Club: '/club' } as const;
function goTab(t: keyof typeof TAB_ROUTES) {
  navigate(TAB_ROUTES[t]);
}

const TAB_LABEL: Record<string, string> = { Market: 'Auction' };
const TAB_ACTIVE = '#59C1F4';
const TAB_IDLE = '#D5E3ED';

// Web/canvas only: silver or cyan gradient clipped to the label glyphs. Native keeps the flat colour.
const labelGradient = (on: boolean) =>
  (Platform.OS === 'web'
    ? { backgroundImage: on ? 'linear-gradient(180deg, #8ED6FB 0%, #4DB4EA 100%)' : 'linear-gradient(180deg, #F4F8FB 0%, #BFD0DD 100%)', backgroundClip: 'text', WebkitBackgroundClip: 'text', color: 'transparent' }
    : { color: on ? TAB_ACTIVE : TAB_IDLE }) as TextStyle;

export function TabBar({ active }: { active: 'Home' | 'Market' | 'Squad' | 'Leagues' | 'Club' }) {
  const tabs = ['Home', 'Market', 'Squad', 'Leagues', 'Club'] as const;
  const inset = initialWindowMetrics?.insets.bottom ?? 0;
  const ss = useSession();
  // Attention dot: lineup not saved (Squad). Meaning is also in the accessibility label, not colour alone.
  const due = (t: string) => t === 'Squad' && ss.squad.length > 0 && !ss.lineupSaved;
  return (
    <View style={[s.tabbar, { paddingBottom: inset }]} accessibilityRole="tablist">
      {tabs.map((t) => {
        const on = t === active;
        return (
          <Pressable key={t} onPress={() => { haptic('tap'); goTab(t); }} style={({ pressed }) => [s.tab, pressed && { opacity: 0.6 }]} accessibilityRole="tab" accessibilityLabel={`${TAB_LABEL[t] ?? t}${due(t) ? ', lineup not saved' : ''}`} accessibilityState={{ selected: on }}>
            <TabGlyph name={t} color={on ? TAB_ACTIVE : TAB_IDLE} size={24} />
            <Text style={[s.tabLabel, labelGradient(on)]}>{(TAB_LABEL[t] ?? t).toUpperCase()}</Text>
            {due(t) ? <View style={{ position: 'absolute', top: 8, left: '54%', width: 9, height: 9, borderRadius: 5, backgroundColor: ui.cta, borderWidth: 1.5, borderColor: '#0B0C12' }} /> : null}
            {on ? <View style={s.tabLine} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// Panel material: soft light from the upper edge, grain strongest at the top and faded out toward the bottom (web/canvas only).
const TAB_GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.045'/%3E%3C/svg%3E")`;
const TAB_LIGHT = 'linear-gradient(180deg, #0E2638 0%, #0B0C12 45%, #0B0C12 100%)';
const tabbarMaterial = (Platform.OS === 'web'
  ? { backgroundImage: `linear-gradient(180deg, rgba(5,21,32,0) 0%, rgba(5,21,32,0.55) 45%, #0B0C12 95%), ${TAB_GRAIN}, ${TAB_LIGHT}` }
  : { experimental_backgroundImage: TAB_LIGHT }) as ViewStyle;

const s = StyleSheet.create({
  card: { paddingVertical: space.md, paddingLeft: 26, paddingRight: space.lg, gap: space.sm },
  btn: { minHeight: MIN_TARGET, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  btnPrimary: { backgroundColor: ui.cta, borderBottomWidth: 3, borderBottomColor: ui.ctaDeep },
  btnSecondary: { backgroundColor: ui.plateMid, borderWidth: 1, borderColor: ui.plateLine },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, alignSelf: 'flex-start' },
  resbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, minHeight: 44, borderRadius: 14, backgroundColor: ui.plateMid, borderWidth: 1, borderColor: ui.plateLine, gap: 12 },
  balance: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  dot: { width: 12, height: 12 },
  screen: { flex: 1, ...screenBackground },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.md, gap: space.md },
  body: { paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.md },
  tabbar: { flexDirection: 'row', minHeight: 76, backgroundColor: '#0B0C12', borderTopWidth: 1, borderTopColor: '#29465C', ...tabbarMaterial },
  tab: { flex: 1, minHeight: 76, alignItems: 'center', paddingTop: 10 },
  tabLabel: { fontFamily: 'Roboto_600SemiBold', fontSize: 11.5, lineHeight: 14, letterSpacing: 0.4, marginTop: 7, transitionProperty: 'color', transitionDuration: '150ms' },
  tabLine: { position: 'absolute', bottom: 13, width: 55, height: 3, backgroundColor: '#59BDED', ...(Platform.OS === 'web' ? ({ backgroundImage: 'linear-gradient(180deg, #8ED6FB 0%, #59BDED 40%, #3C9FD2 100%)' } as object) : { experimental_backgroundImage: 'linear-gradient(180deg, #8ED6FB 0%, #59BDED 40%, #3C9FD2 100%)' }) },
});

// − value + control for money and counts. Value is clamped to [min, max]; holds are not needed at these step sizes.
export function Stepper({ value, onChange, step, min, max, format, label }: { value: number; onChange: (n: number) => void; step: number; min: number; max: number; format: (n: number) => string; label: string }) {
  const dec = value - step >= min;
  const inc = value + step <= max;
  const btn = { width: 56, height: 56, borderRadius: 16, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: ui.plateMid, borderWidth: 1.5, borderColor: ui.plateLine };
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Pressable disabled={!dec} onPress={() => { haptic('tap'); onChange(value - step); }} accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} accessibilityState={{ disabled: !dec }} style={[btn, !dec && { opacity: 0.35 }]}><Text style={{ color: color.text, fontSize: 28, fontWeight: '900' }}>−</Text></Pressable>
      <Text accessibilityRole="adjustable" accessibilityLabel={`${label} ${format(value)}`} style={{ color: color.text, fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{format(value)}</Text>
      <Pressable disabled={!inc} onPress={() => { haptic('tap'); onChange(value + step); }} accessibilityRole="button" accessibilityLabel={`Increase ${label}`} accessibilityState={{ disabled: !inc }} style={[btn, !inc && { opacity: 0.35 }]}><Text style={{ color: color.text, fontSize: 28, fontWeight: '900' }}>+</Text></Pressable>
    </Row>
  );
}
