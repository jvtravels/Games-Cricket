import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Crest, Glyph } from '@/components/ui/icons';
import { AppScreen, Big, Chip, Cta, Field, H, Note, P, Panel, Row2, Sep, Seg, Stat, Tag } from '@/components/ui/kit';
import { leagueTable } from '@/features/mock/data';

import { go } from '@/lib/nav';
import { R } from '@/lib/routes';
import { opponentOf, session, useSession } from '@/lib/session';
import { shareText } from '@/lib/share';
import { toast } from '@/lib/toast';
import { color } from '@/theme/tokens';

// 21 /leagues
export function LeaguesHub() {
  const { round } = useSession();
  return (
    <AppScreen title="Leagues" back={false} tab="Leagues" right={<Tag label="2 of 3 rooms" tone={color.info} />}>
      <Panel tone={color.action}>
        <Row2 to={R.season} title="Monsoon Cup" sub={`Round ${Math.min(round, 7)} of 7 · next: vs ${opponentOf(round)}`} right="19:00" chevron />
        <Tag label="Active" tone={color.action} solid />
      </Panel>
      <Panel>
        <Row2 to={R.invite} title="Harbour Friends" sub="Recruiting · 5 of 8 clubs" chevron badge="Recruiting" />
      </Panel>
      <Note kind="info" title="Three-room limit">You can be in 3 leagues at once. Leave one to join another.</Note>
      <Cta to={R.discover} label="Find a league" tone="secondary" />
      <Cta to={R.createLeague} label="Create a league" />
    </AppScreen>
  );
}

// 22 /leagues/discover
export function Discover() {
  return (
    <AppScreen title="Find a league" subtitle="Public rooms · free entry">
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip label="All" on /><Chip label="Fast" /><Chip label="Daily" /><Chip label="Weekend" />
      </View>
      {[
        ['Dockyard Open', '6 of 8 · daily · IST (UTC+5:30)', 'Join', false],
        ['Weekend Warriors', '10 of 10 · weekend · GMT', 'Full', true],
        ['Pro Ladder', '3 of 6 · daily · SGT', 'Join', false],
      ].map((l) => (
        <Panel key={l[0] as string}>
          <Row2 to={R.season} title={l[0] as string} sub={l[1] as string} chevron />
          <Cta onPress={() => { session.joinLeague(); go(R.season, true); }} label={l[2] as string} tone={l[3] ? 'secondary' : 'primary'} disabled={!!l[3]} />
        </Panel>
      ))}
      <Note kind="locked" title="Private leagues are not listed">Ask a friend for an invite code to join one.</Note>
    </AppScreen>
  );
}

// 23 /leagues/create
export function CreateLeague() {
  const [name, setName] = useState('Harbour Friends');
  const nameOk = name.trim().length >= 3;
  return (
    <AppScreen tab="Leagues" title="Create league" footer={<><Cta to={R.invite} replace disabled={!nameOk} label="Create league" sub="Free entry" /></>}>
      <Field label="LEAGUE NAME" value={name} onChangeText={setName} maxLength={28} right={`${name.length}/28`} error={nameOk ? undefined : 'Use at least 3 characters.'} />
      <H>Clubs</H><Seg options={['4', '6', '8', '10']} active="8" />
      <H>Match cadence</H><Seg options={['Fast', 'Daily', 'Weekend']} active="Daily" />
      <H>Playoffs</H><Seg options={['None', 'Top 2', 'Top 4']} active="Top 4" />
      <H>Visibility</H><Seg options={['Public', 'Private']} active="Private" />
      <Panel>
        <Row2 icon="clock" title="Schedule preview" sub="Starts when 8 clubs join · 7 rounds · final on day 10" />
      </Panel>
      <Note kind="info" title="No entry fee, ever">Leagues are free. Rules lock when the season starts.</Note>
    </AppScreen>
  );
}

// 24 /seasons/[id]/invite
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => `${Array.from({ length: 3 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')}-${Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')}`;
export function Invite() {
  const [code, setCode] = useState('HK7-4Q9M');
  return (
    <AppScreen tab="Leagues" title="Invite clubs" subtitle="Harbour Friends · 5 of 8 joined" footer={<Cta label="Share invite link" onPress={() => shareText(`Join my Boundary league with code ${code}`)} />}>
      <Panel>
        <P>Invite code</P>
        <Big size={34} tone={color.info}>{code}</Big>
        <P>Expires in 47h. Anyone with the code can ask to join.</P>
        <Cta label="Rotate code" tone="secondary" onPress={() => { setCode(newCode()); toast('New code made. The old code stops working.'); }} />
      </Panel>
      <H right="5/8">Members</H>
      <Panel>
        {['Harbour Kings', 'Riverside Comets', 'Dockside Lions', 'Summit Royals', 'Coral Bay XI'].map((n, i) => (
          <View key={n}>{i ? <Sep /> : null}<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 }}><Crest name={n} size={32} /><Text style={{ flex: 1, color: color.text, fontWeight: '800' }}>{n}</Text>{i === 0 ? <Tag label="Commissioner" tone={color.live} /> : null}</View></View>
        ))}
      </Panel>
      <Note kind="pending" title="Waiting for 3 more clubs">If the room is not full in 7 days, it closes and no one loses anything.</Note>
    </AppScreen>
  );
}

// 25 /seasons/[id]
export function SeasonHome() {
  const { round, won, lost } = useSession();
  const played = won + lost;
  return (
    <AppScreen tab="Leagues" title="Monsoon Cup" subtitle={`Season 1 · Round ${Math.min(round, 7)} of 7`} right={<Tag label="Active" tone={color.action} solid />}>
      <View style={{ flexDirection: 'row', gap: 8 }}><Stat label="Rank" value={played ? (won >= lost ? 'Top half' : 'Chasing') : '—'} tone={color.action} /><Stat label="Points" value={String(won * 2)} /><Stat label="Played" value={String(played)} /></View>
      <Panel tone={color.live}>
        <Tag label="Next fixture" tone={color.live} />
        <Row2 to={R.lobby} title={`vs ${opponentOf(round)}`} sub={`Round ${Math.min(round, 7)} · lineup locks 18:45, toss 19:00`} chevron />
      </Panel>
      <H>Rules (locked)</H>
      <Panel>
        <Row2 title="8 clubs · daily cadence" sub="Top 4 reach playoffs" />
        <Sep />
        <Row2 title="Free entry" sub="No fee, no paid advantage" />
      </Panel>
      <Row2 to={R.table} icon="trophy" title="League table" chevron />
      <Row2 to={R.calendar} icon="clock" title="Fixtures and calendar" chevron />
      <Row2 to={R.bracket} icon="trophy" title="Playoff bracket" chevron />
    </AppScreen>
  );
}

// 26 /calendar
export function Calendar() {
  const { round } = useSession();
  return (
    <AppScreen title="Calendar" subtitle="Your time · IST (UTC+5:30)" tab="Leagues" back={false}>
      <Note kind="info" title="Times use your phone's zone">Match start is set by the server. Reminders are optional.</Note>
      {[
        ['TODAY', `vs ${opponentOf(round)}`, '19:00', `Monsoon Cup · R${Math.min(round, 7)}`],
        ['TOMORROW', `at ${opponentOf(round + 1)}`, '19:00', `Monsoon Cup · R${Math.min(round + 1, 7)}`],
        ['SAT', 'vs Pro Ladder side', '21:00', 'Harbour Friends · R1'],
      ].map((f) => (
        <Panel key={f[2] + f[1]}>
          <Tag label={f[0]} tone={color.info} />
          <Row2 to={R.lobby} title={f[1]} sub={f[3]} right={f[2]} chevron />
        </Panel>
      ))}
      <Note kind="pending" title="Rescheduled: R5" >Moved 30 min later because two of your matches overlapped.</Note>
      <Panel><Row2 icon="bell" title="Reminder 30 minutes before" right="On" rightTone={color.action} /></Panel>
    </AppScreen>
  );
}

// 27 /seasons/[id]/table
export function Table() {
  const cell = { color: color.text, fontSize: 13, fontWeight: '800' as const, fontVariant: ['tabular-nums' as const] };
  return (
    <AppScreen title="League table" subtitle="Monsoon Cup · after round 4">
      <Panel>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Text style={{ flex: 1, color: color.textFaint, fontSize: 10, fontWeight: '900' }}>CLUB</Text>
          {['P', 'W', 'L'].map((h) => <Text key={h} style={{ width: 22, textAlign: 'center', color: color.textFaint, fontSize: 10, fontWeight: '900' }}>{h}</Text>)}
          <Text style={{ width: 52, textAlign: 'right', color: color.textFaint, fontSize: 10, fontWeight: '900' }}>NRR</Text>
          <Text style={{ width: 30, textAlign: 'right', color: color.textFaint, fontSize: 10, fontWeight: '900' }}>PTS</Text>
        </View>
        {leagueTable.map((r, i) => (
          <Pressable key={r[0]} disabled={i === 0} onPress={() => go(R.rivalClub)} accessibilityRole={i === 0 ? undefined : 'button'} accessibilityHint={i === 0 ? undefined : 'Opens this club'} accessible accessibilityLabel={`${i + 1}. ${r[0]}. Played ${r[1]}, won ${r[2]}, lost ${r[3]}, points ${r[6]}`} style={{ flexDirection: 'row', gap: 4, alignItems: 'center', minHeight: 46, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 30, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Text style={[cell, { color: i < 4 ? color.action : color.textMuted }]}>{i + 1}</Text>
                {i < 4 ? <Glyph name="check" color={color.action} size={12} /> : null}
              </View>
              <Crest name={r[0]} size={24} />
              <Text numberOfLines={2} style={{ flex: 1, color: color.text, fontSize: 13, lineHeight: 16, fontWeight: '800' }}>{r[0]}</Text>
            </View>
            <Text style={[cell, { width: 22, textAlign: 'center' }]}>{r[1]}</Text>
            <Text style={[cell, { width: 22, textAlign: 'center' }]}>{r[2]}</Text>
            <Text style={[cell, { width: 22, textAlign: 'center' }]}>{r[3]}</Text>
            <Text style={[cell, { width: 52, textAlign: 'right' }]}>{r[5]}</Text>
            <Text style={[cell, { width: 30, textAlign: 'right', color: color.action }]}>{r[6]}</Text>
          </Pressable>
        ))}
      </Panel>
      <Panel>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Glyph name="check" color={color.action} size={16} /><P>The top 4 ranks, marked with a check and green, reach the playoffs.</P></View>
        <P>P played · W won · L lost (ties and no results are shown in the match list) · NRR net run rate (3 decimals, ranked unrounded) · PTS points.</P>
      </Panel>
    </AppScreen>
  );
}

// 28 /seasons/[id]/bracket
function BracketMatch({ a, b, w }: { a: string; b: string; w?: string }) {
  return (
    <Panel style={{ padding: 10 }}>
      {[a, b].map((n) => (
        <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34 }}>
          <Crest name={n} size={22} /><Text numberOfLines={1} style={{ flex: 1, color: w === n ? color.action : color.text, fontWeight: '800', fontSize: 13 }}>{n}</Text>{w === n ? <Glyph name="check" size={16} color={color.action} /> : null}
        </View>
      ))}
    </Panel>
  );
}

export function Bracket() {
  return (
    <AppScreen title="Playoffs" subtitle="Top 4 · Monsoon Cup">
      <H right="Upcoming">Semi-finals</H>
      <BracketMatch a="Harbour Kings" b="Coral Bay XI" />
      <BracketMatch a="Riverside Comets" b="Dockside Lions" />
      <H right="Waiting">Final</H>
      <Panel style={{ alignItems: 'center' }}><Glyph name="trophy" size={34} color={color.coins} /><P>Winners of both semi-finals play on Sunday 19:00.</P></Panel>
      <Note kind="pending" title="Tied or abandoned?">A replay is played the next day. If it cannot be played, the higher seed advances and we say why.</Note>
    </AppScreen>
  );
}
