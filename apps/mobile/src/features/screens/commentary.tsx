import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { AppScreen, Chip, Note, Panel, Sep } from '@/components/ui/kit';
import { color } from '@/theme/tokens';

// UI-only mock (doc 12). Server writes each line from the committed ball. Original fictional text. Audio is pre-generated, off by default.
type Kind = 'BALL' | 'OVER' | 'MILESTONE' | 'DECISION';
const LINES: { ball: string; kind: Kind; text: string; runs?: string }[] = [
  { ball: '14.6', kind: 'OVER', text: 'End of over 14. Harbour Kings 112 for 3. That over cost 9.' },
  { ball: '14.5', kind: 'BALL', text: 'Pike drops short and Brannigan rocks back. Flat six over midwicket.', runs: '6' },
  { ball: '14.4', kind: 'BALL', text: 'Good length, defended back to the bowler.', runs: '•' },
  { ball: '14.3', kind: 'MILESTONE', text: 'Fifty for Brannigan, 31 balls. The dugout is on its feet.', runs: '1' },
  { ball: '14.1', kind: 'DECISION', text: 'Attack taken: Lions go with the spinner. Third attack over, tiring.' },
  { ball: '13.6', kind: 'BALL', text: 'Wicket. Haldane caught at deep cover, trying to hit through the line.', runs: 'W' },
];
const tone = { BALL: color.text, OVER: color.textMuted, MILESTONE: color.coins, DECISION: color.info } as const;

export function CommentaryFeed({ audio: initial = false }: { audio?: boolean }) {
  const [audio, setAudio] = useState(initial);
  return (
    <AppScreen title="Commentary" subtitle="Harbour Kings v Dockside Lions · Over 14" live>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip label="All" on /><Chip label="Wickets" /><Chip label="Boundaries" /><Chip label="Overs" />
      </View>
      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: color.text, fontWeight: '800' }}>Audio commentary</Text>
            <Text style={{ color: color.textMuted, fontSize: 12 }}>{audio ? 'On · English (Indian accent)' : 'Off · Muted during your decisions'}</Text>
          </View>
          <Switch value={audio} onValueChange={setAudio} accessibilityLabel="Voice commentary" trackColor={{ true: color.action, false: 'rgba(255,255,255,0.2)' }} />
        </View>
        {audio ? <Text style={{ color: color.textMuted, fontSize: 12 }}>Plays only between your decisions. Volume follows your phone. Text always stays on screen.</Text> : null}
      </Panel>
      <Panel>
        {LINES.map((l, i) => (
          <View key={l.ball}>
            {i ? <Sep /> : null}
            <View accessible accessibilityLabel={`Over ${l.ball}. ${l.text}`} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8 }}>
              <Text style={{ width: 36, color: color.textFaint, fontWeight: '800', fontSize: 12, fontVariant: ['tabular-nums'] }}>{l.ball}</Text>
              <Text style={{ flex: 1, color: tone[l.kind], fontSize: 13, lineHeight: 18, fontWeight: l.kind === 'BALL' ? '600' : '800' }}>{l.text}</Text>
              {l.runs ? <Text style={{ color: l.runs === 'W' ? color.danger : color.text, fontWeight: '900' }}>{l.runs}</Text> : null}
            </View>
          </View>
        ))}
      </Panel>
      <Note kind="info" title="Written by the match, not guessed">Every line comes from the committed ball. No real commentators or players. Opponent plans stay hidden.</Note>
    </AppScreen>
  );
}
