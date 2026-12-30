import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextProps, View, ViewStyle } from 'react-native';

import { color, MIN_TARGET, radius, space, type } from '@/theme/tokens';

export function T({ variant = 'body', muted, style, ...rest }: TextProps & { variant?: keyof typeof type; muted?: boolean }) {
  return <Text {...rest} style={[type[variant], { color: muted ? color.textMuted : color.text }, style]} />;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ label, onPress, kind = 'primary', disabled, style }: { label: string; onPress?: () => void; kind?: 'primary' | 'secondary'; disabled?: boolean; style?: ViewStyle }) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[s.btn, primary ? s.btnPrimary : s.btnSecondary, disabled && { opacity: 0.45 }, style]}>
      <Text style={[type.body, { fontWeight: '700', color: primary ? color.actionText : color.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'live' | 'action' | 'danger' }) {
  const bg = { neutral: color.surfaceRaised, live: color.live, action: color.action, danger: color.danger }[tone];
  const fg = tone === 'neutral' ? color.textMuted : color.liveText;
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[type.label, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Balance({ kind, amount, reserved }: { kind: 'credits' | 'coins'; amount: number; reserved?: number }) {
  const c = kind === 'credits' ? color.credits : color.coins;
  return (
    <View style={s.balance} accessible accessibilityLabel={`${amount} ${kind}${reserved ? `, ${reserved} reserved` : ''}`}>
      <View style={[s.dot, { backgroundColor: c, borderRadius: kind === 'credits' ? 2 : 6 }]} />
      <Text style={[type.num, { color: c }]}>{amount}</Text>
      <Text style={[type.label, { color: color.textMuted }]}>{kind === 'credits' ? 'Credits' : 'Coins'}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

export function Screen({ title, subtitle, right, children }: { title: string; subtitle?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={s.screen}>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <T variant="display">{title}</T>
          {subtitle ? <T variant="label" muted>{subtitle}</T> : null}
        </View>
        {right}
      </View>
      <View style={s.body}>{children}</View>
    </View>
  );
}

export function TabBar({ active }: { active: 'Home' | 'Market' | 'Squad' | 'Leagues' | 'Club' }) {
  const tabs = ['Home', 'Market', 'Squad', 'Leagues', 'Club'] as const;
  return (
    <View style={s.tabbar} accessibilityRole="tablist">
      {tabs.map((t) => (
        <View key={t} style={s.tab} accessibilityRole="tab" accessibilityState={{ selected: t === active }}>
          <View style={[s.tabIcon, t === active && { backgroundColor: color.action }]} />
          <Text style={[type.label, { color: t === active ? color.text : color.textFaint }]}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: color.surface, borderColor: color.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  btn: { minHeight: MIN_TARGET, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  btnPrimary: { backgroundColor: color.action },
  btnSecondary: { backgroundColor: color.surfaceRaised, borderWidth: 1, borderColor: color.border },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, alignSelf: 'flex-start' },
  balance: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  dot: { width: 12, height: 12 },
  screen: { flex: 1, backgroundColor: color.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.md, gap: space.md },
  body: { flex: 1, paddingHorizontal: space.lg, gap: space.md },
  tabbar: { flexDirection: 'row', backgroundColor: color.surface, borderTopWidth: 1, borderTopColor: color.border, paddingBottom: space.sm },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 },
  tabIcon: { width: 22, height: 22, borderRadius: 6, backgroundColor: color.border },
});
