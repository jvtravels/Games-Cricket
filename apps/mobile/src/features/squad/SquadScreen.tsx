import { View } from 'react-native';

import { Card, Pill, Row, Screen, T, TabBar } from '@/components/ui/primitives';
import { squadGroups } from '@/features/mock/data';
import { color } from '@/theme/tokens';

export default function SquadScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Screen title="Squad" subtitle="18 of 22 slots used · XI valid" right={<Pill label="Lineup saved" tone="action" />}>
        {squadGroups.map((g) => (
          <Card key={g.role}>
            <T variant="label" muted>{g.role.toUpperCase()}</T>
            {g.players.map(([n, r, st]) => (
              <Row key={String(n)} style={{ justifyContent: 'space-between', minHeight: 48 }}>
                <T>{n}</T>
                <Row><T variant="num">{r}</T><Pill label={String(st)} tone={st === 'XI' ? 'action' : 'neutral'} /></Row>
              </Row>
            ))}
          </Card>
        ))}
      </Screen>
      <TabBar active="Squad" />
    </View>
  );
}
