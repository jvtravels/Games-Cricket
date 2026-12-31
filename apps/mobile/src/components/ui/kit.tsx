import { ReactNode, useState } from 'react';
import { screenBackground } from '@/theme/background';
import { AppHeader } from '@/components/ui/AppHeader';
import { Plate as PlateShape } from '@/components/ui/Plate';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { Pressable, ScrollView, Text, TextInput, View, ViewStyle } from 'react-native';

import { Glyph, GlyphName } from '@/components/ui/icons';
import { FadeIn, Pulse, PressScale } from '@/components/ui/motion';
import { TabBar } from '@/components/ui/primitives';
import { back as goBack, go } from '@/lib/nav';
import { NOT_BUILT, toast } from '@/lib/toast';
import { color, font, MIN_TARGET, space, ui } from '@/theme/tokens';

// Shared building blocks for pushed (non-tab) screens. All states carry an icon shape AND text.
const num = { fontVariant: ['tabular-nums' as const] };

type Tab = 'Home' | 'Market' | 'Squad' | 'Leagues' | 'Club';

export function AppScreen({ title, subtitle, back = true, right, tab, footer, children, live, appHeader }: { title: string; subtitle?: string; back?: boolean; right?: ReactNode; tab?: Tab; footer?: ReactNode; appHeader?: boolean; children: ReactNode; live?: boolean }) {
  return (
    <View style={{ flex: 1, ...screenBackground }}>
      {tab || appHeader ? <AppHeader /> : null}
      {appHeader ? null : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingTop: 14, paddingBottom: 6, minHeight: 64 }}>
        {back ? (
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={{ width: MIN_TARGET, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center' }}>
            <Glyph name="back" size={26} />
          </Pressable>
        ) : <View style={{ width: 8 }} />}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} accessibilityRole="header" style={{ color: color.text, fontSize: 28, lineHeight: 30, fontFamily: font.heading, textTransform: 'uppercase' }}>{title}</Text>
          {subtitle ? <Text numberOfLines={1} style={{ color: color.textMuted, fontSize: 13, fontWeight: '600' }}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: space.lg, paddingTop: space.sm, gap: space.md }}><FadeIn y={10} style={{ gap: space.md }}>{children}</FadeIn></ScrollView>
      {footer ? <View style={{ padding: space.lg, paddingTop: space.sm, gap: space.sm, backgroundColor: 'rgba(7,11,26,0.96)', borderTopWidth: 1, borderTopColor: color.border }}>{footer}</View> : null}
      {tab ? <TabBar active={tab} /> : null}
    </View>
  );
}

export function Panel({ children, style, tone }: { children: ReactNode; style?: ViewStyle; tone?: string }) {
  return <PlateShape tone={tone} minHeight={0} style={[{ paddingVertical: space.md, paddingLeft: 26, paddingRight: space.lg, gap: space.sm }, style]}>{children}</PlateShape>;
}

export function H({ children, right }: { children: string; right?: string }) {
  return <SectionTitle title={children} tone={ui.cyan} right={right ? <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '700' }}>{right}</Text> : undefined} />;
}

export function P({ children, muted = true, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  return <Text style={[{ color: muted ? color.textMuted : color.text, fontSize: 14, lineHeight: 20, fontFamily: font.regular }, style]}>{children}</Text>;
}

export function Big({ children, tone = color.text, size = 36 }: { children: ReactNode; tone?: string; size?: number }) {
  return <Text style={[{ color: tone, fontSize: size, lineHeight: size + 4, fontFamily: font.heading, letterSpacing: 0.3 }, num]}>{children}</Text>;
}

type NoteKind = 'info' | 'stale' | 'error' | 'pending' | 'success' | 'locked';
const STATE: Record<NoteKind, { icon: GlyphName; tone: string; label: string }> = {
  info: { icon: 'info', tone: color.info, label: 'Info' },
  stale: { icon: 'cloudOff', tone: color.live, label: 'Offline, showing saved data' },
  error: { icon: 'alert', tone: color.danger, label: 'Problem' },
  pending: { icon: 'clock', tone: color.live, label: 'Pending' },
  success: { icon: 'check', tone: color.action, label: 'Done' },
  locked: { icon: 'shield', tone: color.textMuted, label: 'Unavailable' },
};

export function Note({ kind = 'info', title, children, action }: { kind?: NoteKind; title?: string; children?: ReactNode; action?: string }) {
  const s = STATE[kind];
  return (
    <View accessible accessibilityLabel={`${s.label}. ${title ?? ''}`}>
      <PlateShape tone={s.tone} minHeight={0} style={{ paddingVertical: space.md, paddingLeft: 26, paddingRight: space.lg }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Glyph name={s.icon} color={s.tone} size={22} />
        <View style={{ flex: 1, gap: 2 }}>
          {title ? <Text style={{ color: color.text, fontSize: 15, fontFamily: font.bold }}>{title}</Text> : null}
          {children ? <Text style={{ color: color.textMuted, fontSize: 13, lineHeight: 18, fontFamily: font.regular }}>{children}</Text> : null}
          {action ? <Text style={{ color: s.tone, fontSize: 13, fontFamily: font.bold, marginTop: 4 }}>{action}</Text> : null}
        </View>
        </View>
      </PlateShape>
    </View>
  );
}

export function Row2({ onPress, title, sub, right, rightTone, icon, chevron, badge, to, replace }: { onPress?: () => void; to?: string; replace?: boolean; title: string; sub?: string; right?: string; rightTone?: string; icon?: GlyphName; chevron?: boolean; badge?: string }) {
  return (
    <Pressable onPress={onPress ?? (to ? () => go(to, replace) : chevron ? () => toast(NOT_BUILT) : undefined)} accessibilityRole={onPress || to || chevron ? 'button' : undefined} accessibilityLabel={`${title}${sub ? `. ${sub}` : ''}${right ? `. ${right}` : ''}`} style={({ pressed }) => ({ minHeight: MIN_TARGET + 8, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, opacity: (to || chevron) && pressed ? 0.6 : 1 })}>
      {icon ? <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: color.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}><Glyph name={icon} color={color.info} size={20} /></View> : null}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: color.text, fontSize: 15, fontFamily: font.bold }}>{title}</Text>
        {sub ? <Text numberOfLines={2} style={{ color: color.textMuted, fontSize: 12, lineHeight: 17, fontFamily: font.regular }}>{sub}</Text> : null}
      </View>
      {badge ? <Tag label={badge} tone={color.live} /> : null}
      {right ? <Text style={[{ color: rightTone ?? color.text, fontSize: 14, fontFamily: font.bold }, num]}>{right}</Text> : null}
      {chevron ? <Glyph name="chevron" color={color.textFaint} size={18} /> : null}
    </Pressable>
  );
}

export const Sep = () => <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.08)' }} />;

export function Tag({ label, tone = color.info, solid }: { label: string; tone?: string; solid?: boolean }) {
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 2, borderWidth: 1, borderColor: tone, backgroundColor: solid ? tone : 'rgba(7,11,26,0.6)', alignSelf: 'flex-start' }}>
      <Text style={{ color: solid ? color.actionText : tone, fontSize: 11, fontFamily: font.bold, letterSpacing: 0.8, textTransform: 'uppercase' }}>{label}</Text>
    </View>
  );
}

export function Stat({ label, value, tone = color.text, sub }: { label: string; value: string; tone?: string; sub?: string }) {
  return (
    <View accessible accessibilityLabel={`${label} ${value}`} style={{ flex: 1, minWidth: 90, padding: 12, borderRadius: 3, backgroundColor: ui.plateMid, borderWidth: 1, borderColor: ui.plateLine, gap: 2 }}>
      <Text style={{ color: color.textFaint, fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>{label.toUpperCase()}</Text>
      <Text style={[{ color: tone, fontSize: 24, lineHeight: 28, fontFamily: font.heading }, num]}>{value}</Text>
      {sub ? <Text style={{ color: color.textMuted, fontSize: 11, fontWeight: '600' }}>{sub}</Text> : null}
    </View>
  );
}

export function Field({ email, label, value, placeholder, hint, error, right, onChangeText, maxLength, numeric, upper }: { email?: boolean; numeric?: boolean; upper?: boolean; label: string; value?: string; placeholder?: string; hint?: string; error?: string; right?: string; onChangeText?: (t: string) => void; maxLength?: number }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: ui.cyanText, fontSize: 12, fontFamily: font.bold, letterSpacing: 0.8 }}>{label}</Text>
      <View accessible={!onChangeText} accessibilityLabel={onChangeText ? undefined : `${label}. ${value ?? placeholder ?? ''}`} style={{ minHeight: MIN_TARGET, borderRadius: 3, borderWidth: 1.5, borderColor: error ? color.danger : ui.plateLine, backgroundColor: 'rgba(7,11,26,0.8)', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' }}>
        {onChangeText ? (
          <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={color.textFaint} maxLength={maxLength} accessibilityLabel={label} autoCapitalize={numeric || email ? 'none' : upper ? 'characters' : 'words'} autoCorrect={!upper && !numeric && !email} keyboardType={numeric ? 'number-pad' : email ? 'email-address' : 'default'} style={{ flex: 1, minHeight: MIN_TARGET, color: color.text, fontSize: 16, fontWeight: '600' }} />
        ) : (
          <Text style={{ flex: 1, color: value ? color.text : color.textFaint, fontSize: 16, fontWeight: '600' }}>{value ?? placeholder}</Text>
        )}
        {right ? <Text style={{ color: color.textMuted, fontSize: 13, fontWeight: '700' }}>{right}</Text> : null}
      </View>
      {error ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Glyph name="alert" color={color.danger} size={14} /><Text style={{ color: color.danger, fontSize: 12, fontWeight: '700', flex: 1 }}>{error}</Text></View> : hint ? <Text style={{ color: color.textFaint, fontSize: 12, fontWeight: '500' }}>{hint}</Text> : null}
    </View>
  );
}

export function Seg({ options, active, onChange }: { options: string[]; active: string; onChange?: (o: string) => void }) {
  const [sel, setSel] = useState(active);
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: 'rgba(7,11,26,0.8)', borderRadius: 12, padding: 3, borderWidth: 1, borderColor: color.border }}>
      {options.map((o) => {
        const on = o === sel;
        return (
          <Pressable key={o} onPress={() => { setSel(o); onChange?.(o); }} accessibilityRole="tab" accessibilityLabel={o} accessibilityState={{ selected: on }} style={{ flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: on ? color.action : 'transparent' }}>
            <Text style={{ color: on ? color.actionText : color.textMuted, fontSize: 13, fontWeight: '900' }}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  const [sel, setSel] = useState(!!on);
  return (
    <Pressable onPress={() => { setSel(!sel); onPress?.(); }} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: sel }} style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? 'rgba(61,220,132,0.18)' : color.surfaceRaised, borderWidth: 1, borderColor: sel ? color.action : color.border }}>
      <Text style={{ color: sel ? color.action : color.textMuted, fontSize: 13, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

export function Cta({ label, tone = 'primary', disabled, sub, to, replace, onPress }: { to?: string; replace?: boolean; onPress?: () => void; label: string; tone?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; sub?: string }) {
  const bg = tone === 'primary' ? ui.cta : tone === 'danger' ? 'rgba(255,107,122,0.14)' : ui.plateMid;
  const fg = tone === 'primary' ? ui.onCta : tone === 'danger' ? color.danger : color.text;
  return (
    <PressScale disabled={disabled} buzz={disabled ? null : 'tap'} onPress={onPress ?? (to ? () => go(to, replace) : () => toast(NOT_BUILT))} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={{ minHeight: 54, marginHorizontal: 8, borderRadius: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: tone === 'primary' ? 0 : 1.5, borderColor: tone === 'danger' ? color.danger : ui.cyan, opacity: disabled ? 0.45 : 1, transform: [{ skewX: '-12deg' }], boxShadow: tone === 'primary' && !disabled ? `0 4px 0 ${ui.ctaDeep}` : undefined }}>
      <Text style={{ color: fg, fontSize: 21, lineHeight: 24, fontFamily: font.heading, letterSpacing: 0.4, textTransform: 'uppercase', transform: [{ skewX: '12deg' }] }}>{label}</Text>
      {sub ? <Text style={{ color: fg, fontSize: 11, fontFamily: font.bold, opacity: 0.8, transform: [{ skewX: '12deg' }] }}>{sub}</Text> : null}
    </PressScale>
  );
}

export function Steps({ n, of }: { n: number; of: number }) {
  return (
    <View accessible accessibilityLabel={`Step ${n} of ${of}`} style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: of }, (_, i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < n ? color.action : 'rgba(255,255,255,0.12)' }} />)}
    </View>
  );
}

export function Hero({ children, h = 150, tint = '#1E2F7A' }: { children?: ReactNode; h?: number; tint?: string }) {
  return (
    <View style={{ minHeight: h, borderRadius: 20, overflow: 'hidden', padding: space.lg, justifyContent: 'flex-end', gap: 4, borderWidth: 1, borderColor: 'rgba(120,140,255,0.4)', experimental_backgroundImage: `linear-gradient(160deg, ${tint} 0%, #0B1030 80%)` }}>{children}</View>
  );
}

export function Skeleton({ h = 56 }: { h?: number }) {
  return <Pulse><View accessible accessibilityLabel="Loading" style={{ height: h, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.07)' }} /></Pulse>;
}
