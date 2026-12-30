import { View } from 'react-native';

import { Card, Pill, Row, Screen, T, TabBar } from '@/components/ui/primitives';
import { leagueTable } from '@/features/mock/data';
import { color } from '@/theme/tokens';

export default function LeaguesScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Screen title="Monsoon Cup" subtitle="8 clubs · Round 4 of 7 · Free entry" right={<Pill label="Active" tone="action" />}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="label" muted>CLUB</T><T variant="label" muted>P  W  L  NRR  PTS</T>
          </Row>
          {leagueTable.map((r, i) => (
            <Row key={r[0]} style={{ justifyContent: 'space-between', minHeight: 44 }}>
              <T>{i + 1}. {r[0]}</T>
              <T variant="num" style={{ color: i < 4 ? color.action : color.text }}>{r[1]}  {r[2]}  {r[3]}  {r[5]}  {r[6]}</T>
            </Row>
          ))}
          <T variant="label" muted>Ranked by net run rate (unrounded), shown to 3 decimals. Top 4 reach playoffs.</T>
        </Card>
      </Screen>
      <TabBar active="Leagues" />
    </View>
  );
}
