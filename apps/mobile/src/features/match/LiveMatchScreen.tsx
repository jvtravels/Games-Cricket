import { useState } from 'react';
import { screenBackground } from '@/theme/background';
import { Pressable, Text, View } from 'react-native';

import { HeroButton } from '@/components/ui/HeroButton';
import { Plate as PlateShape } from '@/components/ui/Plate';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { match } from '@/features/mock/data';
import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { color, font, ui } from '@/theme/tokens';

// Game-feel live decision screen: stadium-night backdrop, broadcast scoreboard,
// momentum meter and a "hand" of intent cards. No ads or paid CTAs on this screen.
const GLOW = 'rgba(61,220,132,0.35)';
const LIVE_GLOW = 'rgba(255,154,60,0.5)';
const PANEL = 'rgba(9,33,58,0.96)';
const num = { fontVariant: ['tabular-nums' as const] };

const intents = [
  { key: 'Safe', hint: 'Protect wickets', run: 2, risk: 1, tone: color.info },
  { key: 'Balanced', hint: 'Steady build', run: 3, risk: 2, tone: color.action },
  { key: 'Attack', hint: 'Go big, lose more', run: 5, risk: 4, tone: color.live },
  { key: 'Adaptive', hint: 'Reads the bowler', run: 4, risk: 3, tone: color.credits },
] as const;

function Meter({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <View accessible accessibilityLabel={`${label} ${value} of 5`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text style={{ color: color.textMuted, fontSize: 11, fontWeight: '700', width: 40, letterSpacing: 0.6 }}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ width: 12, height: 6, borderRadius: 2, backgroundColor: i <= value ? tone : 'rgba(255,255,255,0.1)' }} />
        ))}
      </View>
    </View>
  );
}

function Ball({ b }: { b: string }) {
  const wicket = b === 'W';
  const boundary = b === '4' || b === '6';
  const bg = wicket ? ui.danger : boundary ? color.action : ui.plateMid;
  return (
    <View
      accessible
      accessibilityLabel={wicket ? 'Wicket' : `${b} runs`}
      style={{
        width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
        backgroundColor: bg, borderWidth: 1, borderColor: wicket || boundary ? 'transparent' : ui.plateLine,
        boxShadow: boundary ? `0 0 14px ${GLOW}` : wicket ? '0 0 14px rgba(255,107,122,0.5)' : undefined,
      }}>
      <Text style={[{ fontWeight: '800', fontSize: 15, color: wicket || boundary ? '#06281C' : color.text }, num]}>{b}</Text>
    </View>
  );
}

function PlayerPlate({ name, role, a, b, tone }: { name: string; role: string; a: string; b: string; tone: string }) {
  return (
    <PlateShape tone={tone} minHeight={76} id={`lp${role.replace(/\s/g, '')}`} style={{ flex: 1 }}>
      <View style={{ paddingVertical: 10, paddingLeft: 24, paddingRight: 12 }}>
        <Text style={{ color: ui.cyanText, fontSize: 10, fontFamily: font.bold, letterSpacing: 1 }}>{role}</Text>
        <Text numberOfLines={1} style={{ color: ui.title, fontSize: 14, fontFamily: font.bold, marginTop: 2 }}>{name}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
          <Text style={[{ color: tone, fontSize: 24, fontFamily: font.heading }, num]}>{a}</Text>
          <Text style={[{ color: color.textMuted, fontSize: 12, fontFamily: font.semibold }, num]}>{b}</Text>
        </View>
      </View>
    </PlateShape>
  );
}

type Variant = 'decision' | 'queue' | 'impact';

const outList = [
  { id: 'o1', name: 'Rafi Anand', note: 'Batter 58 · not batted yet' },
  { id: 'o2', name: 'Sam Pereira', note: 'Pacer 61 · not batted yet' },
];
const inList = [
  { id: 'i1', name: 'Dev Kapoor', note: 'Batter 69' },
  { id: 'i2', name: 'Ilan Roy', note: 'Spinner 66' },
];

function Choice({ name, note, on, label }: { name: string; note: string; on?: boolean; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={`${label} ${name}, ${note}`} style={{ minHeight: 52, paddingHorizontal: 12, borderRadius: 12, justifyContent: 'center', backgroundColor: on ? 'rgba(76,194,255,0.14)' : ui.plateMid, borderWidth: 2, borderColor: on ? ui.cyan : ui.plateLine }}>
      <Text style={{ color: ui.title, fontSize: 15, fontFamily: font.bold }}>{name}{on ? '  ✓' : ''}</Text>
      <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '600' }}>{note}</Text>
    </Pressable>
  );
}

function ImpactTray() {
  return (
    <View style={{ padding: 16, paddingBottom: 20, gap: 10, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: PANEL, borderTopWidth: 1, borderColor: ui.plateLine }}>
      <SectionHeading style={{ fontSize: 24, fontFamily: font.heading }}>IMPACT PLAYER · ONE PER MATCH</SectionHeading>
      <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '600' }}>The player going out is out for good. Overs they already bowled still count.</Text>
      <Text style={{ color: color.textFaint, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 }}>PLAYER OUT</Text>
      {outList.map((o, i) => <Choice key={o.id} name={o.name} note={o.note} on={i === 0} label="Out:" />)}
      <Text style={{ color: color.textFaint, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 }}>PLAYER IN (BENCH)</Text>
      {inList.map((o, i) => <Choice key={o.id} name={o.name} note={o.note} on={i === 0} label="In:" />)}
      <Text style={{ color: color.action, fontSize: 12, fontWeight: '700' }}>✓ Squad stays legal: 1 keeper, 6 bowlers. Kai Brannigan is at the crease and cannot be replaced.</Text>
      <View style={{ flexDirection: 'row' }}><HeroButton inline label="CONFIRM SUBSTITUTION" a11yLabel="Confirm Impact substitution" onPress={() => go(R.live)} /></View>
      <Text style={{ color: color.textFaint, fontSize: 12, textAlign: 'center', fontWeight: '600' }}>Applies at the start of the next over. Not an ad, not for sale.</Text>
    </View>
  );
}

export default function LiveMatchScreen({ variant = 'decision' }: { variant?: Variant }) {
  const [pick, setPick] = useState<string>('Balanced');
  const queued = variant === 'queue';
  const chosen = intents.find((i) => i.key === pick)!;
  const timePct = Math.round((match.deadline / 30) * 100);

  return (
    <View style={{ flex: 1, ...screenBackground }}>
      {/* Broadcast strip */}
      <View style={{ paddingHorizontal: 16, paddingTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: color.live, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, boxShadow: `0 0 16px ${LIVE_GLOW}` }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color.liveText }} />
          <Text style={{ color: color.liveText, fontWeight: '900', fontSize: 12, letterSpacing: 1.2 }}>{queued ? 'LIVE · OVER 14 IN PLAY' : 'LIVE · OVER 14'}</Text>
        </View>
        <Pressable onPress={() => go(R.scorecard)} accessibilityRole="button" accessibilityLabel="Open scorecard" style={{ minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>SCORECARD ›</Text>
        </Pressable>
      </View>

      {/* Hero scoreboard */}
      <View style={{ alignItems: 'center', paddingTop: 14, paddingHorizontal: 16 }}>
        <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 2 }}>{match.battingTeam.toUpperCase()}</Text>
        <Text accessibilityLabel={`${match.score} after ${match.overs} overs`} style={[{ color: color.text, fontSize: 64, lineHeight: 66, fontFamily: font.display, letterSpacing: 0, textShadowColor: 'rgba(76,194,255,0.45)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 24 }, num]}>{match.score}</Text>
        <Text style={[{ color: color.textMuted, fontSize: 13, fontWeight: '700' }, num]}>{match.overs} overs · vs {match.bowlingTeam}</Text>

        {/* Chase bar */}
        <View style={{ width: '100%', marginTop: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={[{ color: color.text, fontSize: 14, fontWeight: '800' }, num]}>Need {match.need} off {match.balls}</Text>
            <Text style={[{ color: color.live, fontSize: 14, fontWeight: '800' }, num]}>RRR {match.rrr}</Text>
          </View>
          <View accessible accessibilityLabel={`Chase ${Math.round((1 - match.need / match.target) * 100)} percent complete`} style={{ height: 10, borderRadius: 5, backgroundColor: ui.plateMid, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round((1 - match.need / match.target) * 100)}%`, height: '100%', borderRadius: 5, backgroundColor: color.action, boxShadow: `0 0 12px ${GLOW}` }} />
          </View>
        </View>
      </View>

      {/* Players + last six */}
      {variant === 'impact' ? null : (
      <View style={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <PlayerPlate role="ON STRIKE" name="Kai Brannigan" a="41" b="(26)" tone={color.action} />
          <PlayerPlate role="BOWLING" name="R. Sandhu" a="1/24" b="(3.0)" tone={color.danger} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: color.textFaint, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 }}>THIS OVER</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>{match.recent.map((b, i) => <Ball key={i} b={b} />)}</View>
        </View>
        <View accessible accessibilityLabel="Read the situation. Matchup: slight edge to you. Fatigue: one attack over so far." style={{ padding: 8, borderRadius: 12, backgroundColor: ui.plateMid, borderWidth: 1, borderColor: ui.plateLine, gap: 2 }}>
          <Text numberOfLines={2} style={{ color: color.text, fontSize: 12, fontWeight: '600' }}><Text style={{ color: color.textFaint, fontWeight: '800' }}>READ  </Text>You 74 v 68, slight edge. 1 attack over so far; a third in a row costs.</Text>
        </View>
      </View>
      )}

      <View style={{ flex: 1 }} />

      {/* Decision tray */}
      {variant === 'impact' ? <ImpactTray /> : (
      <View style={{ padding: 14, paddingBottom: 16, gap: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: PANEL, borderTopWidth: 1, borderColor: ui.plateLine, boxShadow: '0 -12px 40px rgba(0,0,0,0.5)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <SectionHeading style={{ fontSize: 24, fontFamily: font.heading }}>{queued ? 'SET OVER 15 NOW' : 'OVER 15 · YOUR CALL'}</SectionHeading>
          {queued ? (
            <View accessible accessibilityLabel="Queued, editable until the over ends" style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(61,220,132,0.14)', borderWidth: 1, borderColor: color.action }}>
              <Text style={{ color: color.action, fontWeight: '900', fontSize: 12 }}>QUEUED</Text>
            </View>
          ) : (
          <View accessible accessibilityLabel={`${match.deadline} seconds left`} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,154,60,0.14)', borderWidth: 1, borderColor: color.live }}>
            <Text style={[{ color: color.live, fontWeight: '900', fontSize: 14 }, num]}>{match.deadline}s</Text>
          </View>
          )}
        </View>
        {queued ? null : <View accessible accessibilityLabel="Decision timer" style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)' }}>
          <View style={{ width: `${timePct}%`, height: '100%', borderRadius: 2, backgroundColor: color.live }} />
        </View>}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {intents.map((i) => {
            const on = i.key === pick;
            return (
              <Pressable
                key={i.key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${i.key}. ${i.hint}. Reward ${i.run} of 5, risk ${i.risk} of 5`}
                onPress={() => setPick(i.key)}
                style={{ flexBasis: '48%', flexGrow: 1 }}>
                <PlateShape tone={on ? i.tone : undefined} minHeight={92} id={`in${i.key}`}>
                  <View style={{ paddingVertical: 10, paddingLeft: 22, paddingRight: 10, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ color: ui.title, fontSize: 20, fontFamily: font.heading }}>{i.key.toUpperCase()}</Text>
                      {on ? <Text style={{ color: i.tone, fontSize: 10, fontFamily: font.bold, letterSpacing: 1 }}>SELECTED</Text> : null}
                    </View>
                    <Text style={{ color: ui.cyanText, fontSize: 12, fontFamily: font.regular }}>{i.hint}</Text>
                    <Meter label="RUNS" value={i.run} tone={color.action} />
                    <Meter label="RISK" value={i.risk} tone={ui.danger} />
                  </View>
                </PlateShape>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row' }}>
          <HeroButton inline label={queued ? 'SAVE FOR OVER 15' : 'LOCK IN ' + chosen.key.toUpperCase()} a11yLabel={queued ? `Save ${chosen.key} for over 15` : `Lock in ${chosen.key}`} onPress={() => undefined} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ flex: 1, color: color.textFaint, fontSize: 12, fontWeight: '600' }}>{queued ? 'Edit any time until over 15 starts. Then it locks.' : 'Miss the timer and your saved plan applies.'}</Text>
          <Pressable onPress={() => go(R.impact)} accessibilityRole="button" accessibilityLabel="Impact player. One substitution left" style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center', borderWidth: 1.5, borderColor: ui.cyan, backgroundColor: 'rgba(76,194,255,0.12)' }}>
            <Text style={{ color: ui.cyanText, fontSize: 13, fontFamily: font.bold, letterSpacing: 0.6 }}>IMPACT · 1 LEFT</Text>
          </Pressable>
        </View>
      </View>
      )}
    </View>
  );
}
