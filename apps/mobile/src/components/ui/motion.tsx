import { ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, PressableProps, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';

import { haptic, useReducedMotion } from '@/lib/motion';

const ND = false; // JS driver: works on web, native and the canvas host alike

// Fade + rise on mount. `delay` staggers siblings.
export function FadeIn({ children, delay = 0, y = 14, style }: { children: ReactNode; delay?: number; y?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) { v.setValue(1); return; }
    Animated.timing(v, { toValue: 1, duration: 380, delay, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
  }, [reduced, delay, v]);
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) }] }, style]}>{children}</Animated.View>
  );
}

// Pressable that squishes on press and buzzes lightly.
export function PressScale({ children, style, buzz = 'tap', scaleTo = 0.96, onPressIn, onPressOut, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; buzz?: 'tap' | 'good' | 'big' | 'bad' | null; scaleTo?: number; children?: ReactNode }) {
  const reduced = useReducedMotion();
  const [s] = useState(() => new Animated.Value(1));
  const to = (n: number) => { if (!reduced) Animated.spring(s, { toValue: n, speed: 40, bounciness: 6, useNativeDriver: ND }).start(); };
  return (
    <Pressable {...rest} onPressIn={(e) => { to(scaleTo); if (buzz) haptic(buzz); onPressIn?.(e); }} onPressOut={(e) => { to(1); onPressOut?.(e); }}>
      <Animated.View style={[{ transform: [{ scale: s }] }, style]}>{children as ReactNode}</Animated.View>
    </Pressable>
  );
}

// Number that counts up to its value (rewards, purse). Shows the final value instantly when reduced.
export function CountUp({ to, from = 0, ms = 900, format = (n: number) => String(n), style, prefix = '' }: { to: number; from?: number; ms?: number; format?: (n: number) => string; style?: StyleProp<TextStyle>; prefix?: string }) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(reduced ? to : from);
  useEffect(() => {
    if (reduced) return;
    const v = new Animated.Value(from);
    const id = v.addListener(({ value }) => setN(Math.round(value)));
    Animated.timing(v, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
    return () => v.removeListener(id);
  }, [to, from, ms, reduced]);
  return <Text style={style} accessibilityLabel={`${prefix}${format(to)}`}>{prefix}{format(reduced ? to : n)}</Text>;
}

// Quick pop-in for flashes like FOUR! / SIX! / WICKET!. Re-keys on `k` so it replays each ball.
export function Pop({ k, children, shake }: { k: string | number; children: ReactNode; shake?: boolean }) {
  const reduced = useReducedMotion();
  const [s] = useState(() => new Animated.Value(reduced ? 1 : 0.3));
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) { s.setValue(1); return; }
    s.setValue(0.3);
    Animated.spring(s, { toValue: 1, speed: 18, bounciness: 14, useNativeDriver: ND }).start();
    if (shake) Animated.sequence([6, -6, 4, -4, 0].map((n) => Animated.timing(x, { toValue: n, duration: 55, useNativeDriver: ND }))).start();
  }, [k, reduced, shake, s, x]);
  return <Animated.View style={{ transform: [{ scale: s }, { translateX: x }], alignItems: 'center' }}>{children}</Animated.View>;
}

// Looping soft glow/pulse for the live dot and primary calls to action.
export function Pulse({ children, style, active = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; active?: boolean }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced || !active) { v.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      Animated.timing(v, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduced, active, v]);
  return <Animated.View style={[{ opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }, style]}>{children}</Animated.View>;
}

// Confetti burst for wins and trophies. Decorative only (hidden from screen readers).
const CONF = ['#FFB020', '#2FD27A', '#8FB0FF', '#C084FC', '#FF6B7A'];
export function Confetti({ count = 28, height = 260 }: { count?: number; height?: number }) {
  const reduced = useReducedMotion();
  const [pieces] = useState(() => Array.from({ length: count }, (_, i) => ({ v: new Animated.Value(0), x: ((i * 37) % 100) / 100, dx: ((i * 53) % 60) - 30, d: 1400 + ((i * 97) % 900), c: CONF[i % CONF.length], w: 6 + (i % 3) * 2, r: (i * 71) % 360 })));
  useEffect(() => {
    if (reduced) return;
    const anims = pieces.map((p, i) => Animated.timing(p.v, { toValue: 1, duration: p.d, delay: (i % 8) * 60, easing: Easing.in(Easing.quad), useNativeDriver: ND }));
    Animated.parallel(anims).start();
  }, [reduced, pieces]);
  if (reduced) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0, right: 0, height, overflow: 'hidden' }}>
      {pieces.map((p, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: `${p.x * 100}%`, top: -12, width: p.w, height: p.w * 1.6, backgroundColor: p.c, borderRadius: 2, opacity: p.v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }, { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) }, { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.r + 360}deg`] }) }] }} />
      ))}
    </View>
  );
}
