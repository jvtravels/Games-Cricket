import { View } from 'react-native';

import { Balance, Card, Pill, Row, Screen, T, TabBar } from '@/components/ui/primitives';
import { club, listings } from '@/features/mock/data';
import { color } from '@/theme/tokens';

export default function MarketScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Screen title="Market" subtitle="Updated 20s ago" right={<Balance kind="credits" amount={club.credits - club.reserved} />}>
        <Row>{['All', 'Batters', 'Bowlers', 'Keepers'].map((f, i) => <Pill key={f} label={f} tone={i === 0 ? 'action' : 'neutral'} />)}</Row>
        {listings.map((l) => (
          <Card key={l.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="title">{l.name}</T>
              <T variant="num" style={{ color: color.credits }}>{l.price}</T>
            </Row>
            <T muted>{l.role} · Age {l.age} · Rating {l.rating}</T>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="label" muted>Ends in {l.ends}</T>
              {l.leading ? <Pill label="You lead" tone="action" /> : <Pill label="Open" />}
            </Row>
          </Card>
        ))}
      </Screen>
      <TabBar active="Market" />
    </View>
  );
}
