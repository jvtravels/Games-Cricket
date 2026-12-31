import { useState } from 'react';
import { AppHeader } from '@/components/ui/AppHeader';
import { screenBackground } from '@/theme/background';
import { View } from 'react-native';

import { Button, Card, Pill, Row, Screen, T, TabBar } from '@/components/ui/primitives';
import { useSession } from '@/lib/session';
import { useXI } from '@/lib/xi';
import { back } from '@/lib/nav';
import { color } from '@/theme/tokens';

// UI-only mock: pick captain and vice-captain. Leadership is a proposed trainable rating (engine v4, not built yet).
const LEADERSHIP: Record<string, number> = {
  'Kai Brannigan': 82, 'Dev Okonkwo': 66, 'Nico Haldane': 77, 'Ben Adeyemi': 58, 'Eli Marchetti': 71,
  'Sam Reyes': 60, 'Lars Mbeki': 74, 'Yusuf Tanner': 63, 'Omar Pike': 55, 'Tomas Okafor': 69, 'Ravi Santorini': 61,
};

function effect(l: number) {
  const e = ((l - 70) / 30) * 0.1;
  return e >= 0 ? 'Calms the team under pressure' : 'Slightly rattles the team under pressure';
}

export default function CaptainPicker({ locked = false }: { locked?: boolean }) {
  const { xi: lineupXI } = useXI();
  const { round } = useSession();
  const [cap, setCap] = useState(() => lineupXI.find((p) => p.tag === 'C')?.n ?? '');
  const [vc, setVc] = useState(() => lineupXI.find((p) => p.tag === 'VC')?.n ?? '');
  const pick = (n: string, role: 'C' | 'VC') => {
    if (locked) return;
    if (role === 'C') { setCap(n); if (vc === n) setVc(''); } else { setVc(n); if (cap === n) setCap(''); }
  };
  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <Screen header={<AppHeader />} title="Captain" subtitle={locked ? 'Locked for this match' : `Monsoon Cup R${Math.min(round, 7)} · locks at 18:45`} right={<Pill label={locked ? 'Locked' : cap && vc ? 'Valid' : 'Pick both'} tone={locked ? 'neutral' : cap && vc ? 'action' : 'danger'} />}>
        <Card>
          <T variant="title">How captaincy works</T>
          <T variant="label" muted>Captain: leads the team and is shown on the scorecard. It does not change match odds yet. We will say so here before that ever changes.</T>
          <T variant="label" muted>Vice-captain: takes over automatically if the captain is substituted, rested or unavailable.</T>
          <T variant="label" muted>Free for every club. Changes only between matches.</T>
        </Card>
        {lineupXI.map((p) => {
          const l = LEADERSHIP[p.n] ?? Math.max(40, p.r - 4);
          const isC = p.n === cap;
          const isV = p.n === vc;
          return (
            <Card key={p.n} style={{ borderColor: isC ? color.live : isV ? color.action : undefined }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T variant="title">{p.n}</T>
                  <T variant="label" muted>{p.role} · rating {p.r}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T variant="label" muted>LEADERSHIP</T>
                  <T variant="num">{l}</T>
                </View>
              </Row>
              <T variant="label" muted>{effect(l)}</T>
              <Row style={{ gap: 8 }}>
                <Button label={isC ? 'Captain ✓' : 'Captain'} kind={isC ? 'primary' : 'secondary'} disabled={locked} a11y={`Make ${p.n} captain`} style={{ flex: 1 }} onPress={() => pick(p.n, 'C')} />
                <Button label={isV ? 'Vice ✓' : 'Vice'} kind={isV ? 'primary' : 'secondary'} disabled={locked} a11y={`Make ${p.n} vice-captain`} style={{ flex: 1 }} onPress={() => pick(p.n, 'VC')} />
              </Row>
            </Card>
          );
        })}
        <T variant="label" muted>The captain cannot be the Impact player taken out. Change the captain between matches first.</T>
        <Button label="Save captain and vice-captain" disabled={locked || !cap || !vc} onPress={() => back()} />
      </Screen>
      <TabBar active="Squad" />
    </View>
  );
}
