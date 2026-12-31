import { Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Crest } from '@/components/ui/icons';
import { Plate } from '@/components/ui/Plate';
import { Pill, Row, Screen, T, TabBar } from '@/components/ui/primitives';
import { screenBackground } from '@/theme/background';
import { font, ui } from '@/theme/tokens';

// UI-only mock: another club, opened from a league table. Squad is public inside a league. Read only.
const SQUAD = [
  ['Zane Whitlock', 'Spinner', 67], ['Rohan Dey', 'Opener', 71], ['Kofi Adeyemi', 'Pace bowler', 69], ['Ishaan Rao', 'Finisher', 64], ['Tomas Vega', 'Wicketkeeper', 62],
] as const;

export default function RivalClubScreen() {
  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <Screen header={<AppHeader />} title="Dockside Lions" subtitle="Rival club · Port Meridian">
        <Plate id="rc" minHeight={96}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingLeft: 20, gap: 14 }}>
            <Crest name="Dockside Lions" size={64} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: ui.title, fontSize: 20, fontFamily: font.heading }}>3rd in Monsoon Cup</Text>
              <T variant="label" muted>Played 4 · Won 2 · Lost 2</T>
            </View>
          </View>
        </Plate>
        <T variant="label" muted>PLAYERS</T>
        {SQUAD.map((p, i) => (
          <View key={p[0]} accessible accessibilityLabel={`${p[0]}, ${p[1]}, rating ${p[2]}`}>
            <Plate id={`rcp${i}`} minHeight={60}>
              <Row style={{ padding: 12, paddingLeft: 20, justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ color: ui.title, fontSize: 18, fontFamily: font.heading }}>{p[0]}</Text>
                  <T variant="label" muted>{p[1]}</T>
                </View>
                <Pill label={`Rating ${p[2]}`} />
              </Row>
            </Plate>
          </View>
        ))}
      </Screen>
      <TabBar active="Leagues" />
    </View>
  );
}
