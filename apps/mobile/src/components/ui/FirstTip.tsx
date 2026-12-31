import { Pressable, Text, View } from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';

import { Glyph } from '@/components/ui/icons';
import { haptic } from '@/lib/motion';
import { session, useSession } from '@/lib/session';
import { font, ui } from '@/theme/tokens';

// One short tip, shown the first time a tab is opened, above the tab bar. "Got it" dismisses it for good (kept in the
// prototype session flags; the server will own this later). Static, no animation, so it respects reduced motion.
// Never use on live match screens: no interruptions during live decisions.
export function FirstTip({ id, title, body }: { id: string; title: string; body: string }) {
  const ss = useSession();
  if (!ss.ready || ss.flags[`tip:${id}`]) return null;
  const bottom = 76 + (initialWindowMetrics?.insets.bottom ?? 0) + 8;
  return (
    <View style={{ position: 'absolute', left: 10, right: 10, bottom, backgroundColor: ui.plateMid, borderWidth: 1, borderColor: ui.cyan, borderRadius: 3, padding: 12, gap: 8 }} accessibilityRole="alert">
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Glyph name="info" color={ui.cyan} size={22} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: ui.title, fontFamily: font.bold, fontSize: 15 }}>{title}</Text>
          <Text style={{ color: ui.cyanText, fontFamily: font.regular, fontSize: 13.5, lineHeight: 19 }}>{body}</Text>
        </View>
      </View>
      <Pressable onPress={() => { haptic('tap'); session.setFlag(`tip:${id}`); }} accessibilityRole="button" accessibilityLabel={`Got it. Dismiss the ${title} tip`} style={{ alignSelf: 'flex-end', minHeight: 44, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: ui.cta, transform: [{ skewX: '-12deg' }] }}>
        <Text style={{ color: ui.onCta, fontFamily: font.heading, fontSize: 17, transform: [{ skewX: '12deg' }] }}>GOT IT</Text>
      </Pressable>
    </View>
  );
}
