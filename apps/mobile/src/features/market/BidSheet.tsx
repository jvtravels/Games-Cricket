import { View } from 'react-native';

import { Button, Card, Row, T } from '@/components/ui/primitives';
import { color, space } from '@/theme/tokens';

export default function BidSheet() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space.lg, gap: space.md, justifyContent: 'flex-end' }}>
      <T variant="title">Place your maximum</T>
      <T muted>Arjun Veldt · Opening bat · Current price 85</T>
      <Card>
        <T variant="label" muted>YOUR MAXIMUM (PRIVATE)</T>
        <T variant="score">120</T>
        <Row style={{ justifyContent: 'space-between' }}><T muted>Reserved now</T><T variant="num" style={{ color: color.credits }}>120 credits</T></Row>
        <Row style={{ justifyContent: 'space-between' }}><T muted>Squad slot reserved</T><T variant="num">1 of 4 free</T></Row>
        <T variant="label" muted>You only pay the second-highest bid plus 5. Rivals never see your maximum.</T>
      </Card>
      <Button label="Confirm binding bid" />
      <Button label="Cancel" kind="secondary" />
    </View>
  );
}
