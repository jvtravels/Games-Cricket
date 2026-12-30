import { View } from 'react-native';

import { Balance, Button, Card, Pill, Row, Screen, T, TabBar } from '@/components/ui/primitives';
import { club, nextFixture } from '@/features/mock/data';
import { color, space } from '@/theme/tokens';

export default function HomeScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Screen title={club.name} subtitle={club.city} right={<Pill label="Season 1" />}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Balance kind="credits" amount={club.credits} reserved={club.reserved} />
          <Balance kind="coins" amount={club.coins} />
        </Row>
        <T variant="label" muted>{club.reserved} credits reserved in live bids</T>
        <Card>
          <Row><Pill label="NEXT MATCH" tone="live" /><T variant="label" muted>{nextFixture.league}</T></Row>
          <T variant="title">vs {nextFixture.opponent}</T>
          <T muted>{nextFixture.when}</T>
          <T variant="label" style={{ color: color.live }}>{nextFixture.status}</T>
          <Button label="Set lineup and plan" />
        </Card>
        <Card>
          <T variant="label" muted>NEEDS ATTENTION</T>
          <Row style={{ justifyContent: 'space-between' }}><T>Outbid on Tomas Okafor</T><Pill label="Bid again" tone="danger" /></Row>
          <Row style={{ justifyContent: 'space-between' }}><T>Training available: 3 players</T><Pill label="Weekly" /></Row>
        </Card>
      </Screen>
      <TabBar active="Home" />
    </View>
  );
}
