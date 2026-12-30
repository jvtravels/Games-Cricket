import { View } from 'react-native';

import { Button, Card, Pill, Row, T } from '@/components/ui/primitives';
import { match } from '@/features/mock/data';
import { color, radius, space } from '@/theme/tokens';

export default function LiveMatchScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space.lg, gap: space.md }}>
      <Card style={{ backgroundColor: color.surfaceRaised }}>
        <Row style={{ justifyContent: 'space-between' }}><Pill label="LIVE · Over 14" tone="live" /><T variant="label" muted>Powerplay done</T></Row>
        <T variant="label" muted>{match.battingTeam} vs {match.bowlingTeam}</T>
        <T variant="score">{match.score} <T variant="body" muted>({match.overs})</T></T>
        <T>Need {match.need} from {match.balls} balls · RRR {match.rrr}</T>
        <Row>{match.recent.map((b, i) => (
          <View key={i} accessible accessibilityLabel={b === 'W' ? 'Wicket' : `${b} runs`} style={{ width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: b === 'W' ? color.danger : b === '4' || b === '6' ? color.action : color.surface, borderWidth: 1, borderColor: color.border }}>
            <T variant="num" style={{ color: b === 'W' || b === '4' || b === '6' ? color.actionText : color.text }}>{b}</T>
          </View>
        ))}</Row>
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><T variant="title">Over 15 decision</T><Pill label={`${match.deadline}s left`} tone="live" /></Row>
        <T muted>Choose batting intent. If you miss the deadline, your saved plan applies.</T>
        <Row>{['Safe', 'Balanced', 'Attack', 'Adaptive'].map((m) => <Button key={m} label={m} kind={m === 'Balanced' ? 'primary' : 'secondary'} style={{ flex: 1, paddingHorizontal: 4 }} />)}</Row>
        <T variant="label" muted>Attack scores faster but loses wickets more often. Long attack streaks tire batters.</T>
      </Card>
      <Row><Button label="Impact player" kind="secondary" style={{ flex: 1 }} /><Button label="Scorecard" kind="secondary" style={{ flex: 1 }} /></Row>
    </View>
  );
}
