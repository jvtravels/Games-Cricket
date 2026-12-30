import { View } from 'react-native';

import { Balance, Button, Card, Pill, Row, Screen, T, TabBar } from '@/components/ui/primitives';
import { club } from '@/features/mock/data';
import { color } from '@/theme/tokens';

export default function ClubScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Screen title="Club" subtitle={`${club.name} · Founded Season 1`}>
        <Card>
          <T variant="label" muted>WALLET (NEVER CONVERTIBLE)</T>
          <Balance kind="credits" amount={club.credits} reserved={club.reserved} />
          <T variant="label" muted>Credits buy players in auctions. Reserved: {club.reserved}.</T>
          <Balance kind="coins" amount={club.coins} />
          <T variant="label" muted>Coins buy cosmetics only. No gameplay advantage.</T>
        </Card>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}><T variant="title">Trophies</T><Pill label="0" /></Row>
          <T muted>History appears after your first season.</T>
        </Card>
        <Button label="Cosmetic shop" kind="secondary" />
      </Screen>
      <TabBar active="Club" />
    </View>
  );
}
