import { Pressable, Text, View } from 'react-native';

import { font, ui } from '@/theme/tokens';

export type TabItem = { key: string; label: string; active?: boolean; onPress: () => void };

// The one top tab strip for Auction, Squad and Leagues: condensed heading type, cyan when active, 3px underline,
// thin dividers between tabs and a rule underneath. Change it here and every screen follows.
export function TabStrip({ items }: { items: readonly TabItem[] }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: ui.plateLine }}>
      {items.map((t, i) => (
        <View key={t.key} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
          {i ? <View style={{ width: 1, height: 24, backgroundColor: ui.divider }} /> : null}
          <Pressable
            onPress={t.onPress}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: !!t.active }}
            style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: t.active ? ui.cyan : 'transparent', marginBottom: -1 }}
          >
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: t.active ? ui.cyan : ui.title, fontSize: 19, letterSpacing: 0.3, fontFamily: font.heading }}>{t.label}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
