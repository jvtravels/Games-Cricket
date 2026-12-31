import { useEffect, useMemo, useReducer } from 'react';
import { screenBackground } from '@/theme/background';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Pop, PressScale, Pulse } from '@/components/ui/motion';
import { haptic } from '@/lib/motion';
import { go } from '@/lib/nav';
import { BAT, BOWL, hashSeed, type Intent, type Kind, type Plan, playOver, runsOf, START } from '@/lib/matchSim';
import { R } from '@/lib/routes';
import { opponentOf, session, useSession } from '@/lib/session';
import { kindOf, STARTER_POOL } from '@/lib/starterDraft';
import { color } from '@/theme/tokens';

// Ball-by-ball live match for the prototype: every ball is revealed with commentary, your calls at over boundaries
// change the next over, and the match ends in a real result. PROTOTYPE ONLY: the server owns outcomes in the real game.
const num = { fontVariant: ['tabular-nums' as const] };
const GLOW = 'rgba(61,220,132,0.35)';
const INTENTS: { key: Intent; hint: string }[] = [
  { key: 'Safe', hint: 'Protect wickets' }, { key: 'Balanced', hint: 'Steady build' }, { key: 'Attack', hint: 'Go big, lose more' }, { key: 'Adaptive', hint: 'Reads the bowler' },
];
const PLANS: { key: Plan; hint: string }[] = [
  { key: 'Yorkers', hint: 'Full and at the toes' }, { key: 'Pace off', hint: 'Slower balls, mix it up' }, { key: 'Spin', hint: 'Turn and drift' }, { key: 'Attack field', hint: 'Fielders in, hunt wickets' },
];
const STEPS = [{ inn: 1, over: 16 }, { inn: 1, over: 17 }, { inn: 1, over: 18 }, { inn: 1, over: 19 }, { inn: 1, over: 20 }, { inn: 2, over: 17 }, { inn: 2, over: 18 }, { inn: 2, over: 19 }, { inn: 2, over: 20 }] as const;
const OPP_BAT = ['A. Cordell', 'P. Nwosu', 'L. Hartmann', 'D. Iyer', 'S. Brandt', 'M. Okoye', 'T. Valdez', 'J. Rane', 'K. Osei', 'B. Lund', 'F. Moreau'];
const OPP_BOWL = ['R. Sandhu', 'M. Varga', 'T. Idowu', 'K. Lund'];
const LINES: Record<Kind, string[]> = {
  '0': ['{s} defends. {b} beats the bat, no run.', 'Dot ball. {b} is building the pressure.', '{s} cannot get it away.'],
  '1': ['{s} nudges it into the gap for one.', 'Pushed to cover, they scamper a single.', '{s} works it off the pads.'],
  '2': ['{s} finds the gap and comes back for two!', 'Well run twos, {s} is hustling.'],
  '4': ['FOUR! {s} drives {b} through the covers!', 'FOUR! Pulled away, it races to the rope.', 'FOUR! Beautifully timed by {s}.'],
  '6': ['SIX! {s} launches {b} over long-on!', 'SIX! That one is out of the ground!', 'SIX! {s} swings and connects, the crowd erupts.'],
  W: ['WICKET! {b} gets {s}! Huge moment.', 'WICKET! {s} holes out, the dugout is up on its feet.', 'WICKET! Clean bowled, {s} is gone.'],
};
const line = (k: Kind, s: string, b: string, salt: number) => LINES[k][salt % LINES[k].length].replace('{s}', s).replace('{b}', b);
const overs = (b: number) => `${Math.floor(b / 6)}.${b % 6}`;

type Bt = { n: string; r: number };
type Phase = 'decide' | 'play' | 'overEnd' | 'break' | 'done';
type St = {
  i: number; phase: Phase; sec: number; queue: Kind[]; k: number;
  my: { runs: number; w: number; balls: number }; opp: { runs: number; w: number; balls: number };
  strike: Bt; non: Bt; nb: number; over: Kind[]; feed: { t: string; k: Kind }[]; flash: Kind | null;
  target: number; won: boolean | null; top: Bt; fours: number; sixes: number;
};
type Act = { t: 'lock'; c: string } | { t: 'tick' } | { t: 'sec' } | { t: 'next' } | { t: 'chase' };
type Names = { bat: string[]; bowl: string[]; round: number };

function init(n: Names): St {
  return { i: 0, phase: 'decide', sec: 15, queue: [], k: 0, my: { runs: START.myRuns, w: START.myWkts, balls: START.myBalls }, opp: { runs: START.oppRuns, w: START.oppWkts, balls: START.oppBalls },
    strike: { n: n.bat[0], r: 31 }, non: { n: n.bat[1], r: 12 }, nb: 2, over: [], feed: [{ t: 'Over 16 coming up. The crowd is on its feet.', k: '0' }], flash: null, target: 0, won: null, top: { n: n.bat[0], r: 31 }, fours: 0, sixes: 0 };
}

function makeReducer(n: Names) {
  return (s: St, a: Act): St => {
    const step = STEPS[s.i];
    if (a.t === 'sec') {
      return s.phase === 'decide' ? (s.sec <= 1 ? reduceLock(s, step.inn === 1 ? 'Balanced' : 'Spin') : { ...s, sec: s.sec - 1 }) : s;
    }
    if (a.t === 'lock') return s.phase === 'decide' ? reduceLock(s, a.c) : s;
    if (a.t === 'chase') {
      const i = 5;
      return { ...s, i, phase: 'decide', sec: 15, strike: { n: OPP_BAT[0], r: 22 }, non: { n: OPP_BAT[1], r: 9 }, nb: 2, over: [], target: s.my.runs + 1, flash: null,
        feed: [{ t: `Innings break. ${n.bat[0]} and co. set ${s.my.runs + 1}. Rookie XI need it off 24.`, k: '0' }, ...s.feed] };
    }
    if (a.t === 'tick') {
      if (s.phase !== 'play') return s;
      const kind = s.queue[s.k];
      const inn1 = step.inn === 1;
      const bowler = inn1 ? OPP_BOWL[s.i % OPP_BOWL.length] : n.bowl[(s.i - 5) % n.bowl.length];
      const text = line(kind, s.strike.n, bowler, s.k + s.i);
      const r = runsOf(kind);
      const side = inn1 ? s.my : s.opp;
      const next = { ...side, runs: side.runs + r, w: side.w + (kind === 'W' ? 1 : 0), balls: side.balls + 1 };
      let strike = { ...s.strike, r: s.strike.r + r };
      let non = s.non;
      let nb = s.nb;
      const pool = inn1 ? n.bat : OPP_BAT;
      if (kind === 'W') { strike = { n: pool[nb % pool.length], r: 0 }; nb += 1; }
      else if (r % 2 === 1) { const t = strike; strike = non; non = t; }
      const top = inn1 && strike.r > s.top.r && kind !== 'W' ? strike : inn1 && s.strike.r + r > s.top.r && kind !== 'W' ? { n: s.strike.n, r: s.strike.r + r } : s.top;
      const over = [...s.over, kind];
      const chaseDone = !inn1 && next.runs >= s.target;
      const allOut = next.w >= 10;
      const lastBall = s.k + 1 >= s.queue.length || chaseDone || allOut;
      let won: boolean | null = s.won;
      if (!inn1) { if (chaseDone) won = false; else if (allOut) won = true; else if (lastBall && s.i === STEPS.length - 1) won = next.runs < s.target; }
      const fours = s.fours + (inn1 && kind === '4' ? 1 : 0);
      const sixes = s.sixes + (inn1 && kind === '6' ? 1 : 0);
      return { ...s, fours, sixes, my: inn1 ? next : s.my, opp: inn1 ? s.opp : next, strike, non, nb, top, over, k: s.k + 1, flash: kind === '4' || kind === '6' || kind === 'W' ? kind : null,
        feed: [{ t: text, k: kind }, ...s.feed].slice(0, 30), phase: lastBall ? 'overEnd' : 'play', won };
    }
    // next
    const last = s.i === STEPS.length - 1;
    if (step.inn === 1 && (s.i === 4 || s.my.w >= 10)) return { ...s, phase: 'break', flash: null };
    if (step.inn === 2 && (s.won !== null || last)) return { ...s, phase: 'done', flash: null, won: s.won ?? s.opp.runs < s.target };
    const swap = { strike: s.non, non: s.strike };
    return { ...s, ...swap, i: s.i + 1, phase: 'decide', sec: 15, over: [], flash: null };
  };
  function reduceLock(s: St, c: string): St {
    const inn1 = STEPS[s.i].inn === 1;
    const seed = hashSeed(`${n.round}|${s.i}|${c}`);
    const table = inn1 ? BAT[c as Intent] : BOWL[c as Plan];
    return { ...s, phase: 'play', queue: playOver(table, seed), k: 0, over: [], flash: null,
      feed: [{ t: inn1 ? `Over ${STEPS[s.i].over}: you chose ${c}.` : `Over ${STEPS[s.i].over}: plan is ${c}.`, k: '0' as Kind }, ...s.feed] };
  }
}

function Chip({ k }: { k: Kind }) {
  const w = k === 'W', b = k === '4' || k === '6';
  return (
    <View accessible accessibilityLabel={w ? 'Wicket' : `${k} runs`} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: w ? color.danger : b ? color.action : 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: w || b ? 'transparent' : 'rgba(255,255,255,0.14)' }}>
      <Text style={[{ fontWeight: '800', fontSize: 14, color: w || b ? '#06281C' : color.text }, num]}>{k}</Text>
    </View>
  );
}

export default function LivePlay() {
  const ss = useSession();
  const names = useMemo<Names>(() => {
    const sq = ss.squad.map((id) => STARTER_POOL.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p).sort((a, b) => b.rating - a.rating);
    const bat = sq.filter((p) => kindOf(p.role) !== 'bowl').map((p) => p.name);
    const bowl = sq.filter((p) => kindOf(p.role) === 'bowl' || kindOf(p.role) === 'all').map((p) => p.name);
    return { bat: [...bat, 'Kai Brannigan', 'Dev Okonkwo', 'Nico Haldane'].slice(0, Math.max(bat.length, 3)), bowl: bowl.length ? bowl : ['Lars Mbeki', 'Yusuf Tanner'], round: ss.round };
  }, [ss.squad, ss.round]);
  const [s, d] = useReducer(useMemo(() => makeReducer(names), [names]), names, init);
  const step = STEPS[s.i];
  const inn1 = step.inn === 1;
  const opts = inn1 ? INTENTS : PLANS;
  const opp = opponentOf(ss.round);

  useEffect(() => {
    if (s.phase === 'play') { const t = setTimeout(() => d({ t: 'tick' }), 950); return () => clearTimeout(t); }
    if (s.phase === 'overEnd') { const t = setTimeout(() => d({ t: 'next' }), 1500); return () => clearTimeout(t); }
    if (s.phase === 'decide') { const t = setTimeout(() => d({ t: 'sec' }), 1000); return () => clearTimeout(t); }
    return undefined;
  }, [s.phase, s.k, s.sec, s.i]);

  useEffect(() => {
    if (s.flash === 'W') haptic(inn1 ? 'bad' : 'good');
    else if (s.flash === '6') haptic('big');
    else if (s.flash === '4') haptic('good');
  }, [s.flash, s.k]); // eslint-disable-line react-hooks/exhaustive-deps

  const needRuns = s.target - s.opp.runs;
  const ballsLeft = 120 - s.opp.balls;
  const flashText = s.flash === 'W' ? 'WICKET!' : s.flash === '6' ? 'SIX!' : s.flash === '4' ? 'FOUR!' : null;
  const margin = s.won ? `${s.target - 1 - s.opp.runs} runs` : `${Math.max(1, 10 - s.opp.w)} wickets`;

  const finish = () => {
    const won = !!s.won;
    session.finishMatch(won, { my: `${s.my.runs}/${s.my.w}`, opp: `${s.opp.runs}/${s.opp.w}`, margin: `${won ? 'won' : 'lost'} by ${margin}`, won, star: `${s.top.n} ${s.top.r}`, notes: [`${s.sixes} sixes and ${s.fours} fours in the last 5 overs of your innings`, `${s.opp.w - START.oppWkts} wickets in the defence, they ended ${s.opp.runs}/${s.opp.w}`, won ? `They needed ${s.target - START.oppRuns} off 24 and fell ${s.target - s.opp.runs} short` : `They got there with ${Math.max(0, 120 - s.opp.balls)} balls to spare`] });
    go(R.result, true);
  };

  return (
    <View style={{ flex: 1, ...screenBackground }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pulse style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: color.live, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color.liveText }} />
          <Text style={{ color: color.liveText, fontWeight: '900', fontSize: 12, letterSpacing: 1.2 }}>{s.phase === 'break' ? 'INNINGS BREAK' : s.phase === 'done' ? 'FULL TIME' : `LIVE · ${inn1 ? 'INNINGS 1' : 'INNINGS 2'} · OVER ${step.over}`}</Text>
        </Pulse>
        <Pressable onPress={() => go(R.scorecard)} accessibilityRole="button" accessibilityLabel="Open scorecard" style={{ minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>SCORECARD ›</Text>
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
      <View style={{ alignItems: 'center', paddingTop: 8, paddingHorizontal: 16 }}>
        <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 2 }}>{(inn1 || s.phase === 'break' ? ss.clubName : opp).toUpperCase()}</Text>
        <Text accessibilityLabel={`${inn1 || s.phase === 'break' ? s.my.runs : s.opp.runs} for ${inn1 || s.phase === 'break' ? s.my.w : s.opp.w}`} style={[{ color: color.text, fontSize: 56, lineHeight: 60, fontWeight: '900', letterSpacing: -2 }, num]}>
          {inn1 || s.phase === 'break' ? `${s.my.runs}/${s.my.w}` : `${s.opp.runs}/${s.opp.w}`}
        </Text>
        <Text style={[{ color: color.textMuted, fontSize: 13, fontWeight: '700' }, num]}>
          {inn1 || s.phase === 'break' ? `${overs(s.my.balls)} overs · vs ${opp}` : `${overs(s.opp.balls)} overs · chasing ${s.target}`}
        </Text>
        {!inn1 && s.phase !== 'break' ? (
          <Text style={[{ color: color.live, fontSize: 15, fontWeight: '900', marginTop: 6 }, num]}>{s.won === null ? `Need ${Math.max(needRuns, 0)} off ${ballsLeft}` : ''}</Text>
        ) : null}
      </View>

      {s.phase === 'break' ? null : (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, padding: 10, borderRadius: 12, backgroundColor: 'rgba(7,11,26,0.75)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderLeftWidth: 3, borderLeftColor: color.action }}>
              <Text style={{ color: color.textFaint, fontSize: 10, fontWeight: '800', letterSpacing: 1 }}>ON STRIKE</Text>
              <Text numberOfLines={1} style={{ color: color.text, fontSize: 14, fontWeight: '700' }}>{s.strike.n}</Text>
              <Text style={[{ color: color.action, fontSize: 22, fontWeight: '900' }, num]}>{s.strike.r}</Text>
            </View>
            <View style={{ flex: 1, padding: 10, borderRadius: 12, backgroundColor: 'rgba(7,11,26,0.75)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderLeftWidth: 3, borderLeftColor: color.danger }}>
              <Text style={{ color: color.textFaint, fontSize: 10, fontWeight: '800', letterSpacing: 1 }}>BOWLING</Text>
              <Text numberOfLines={1} style={{ color: color.text, fontSize: 14, fontWeight: '700' }}>{inn1 ? OPP_BOWL[s.i % OPP_BOWL.length] : names.bowl[(s.i - 5 + names.bowl.length) % names.bowl.length]}</Text>
              <Text style={[{ color: color.danger, fontSize: 22, fontWeight: '900' }, num]}>{`${s.over.length}/6`}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 }}>
            <Text style={{ color: color.textFaint, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 }}>THIS OVER</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>{s.over.map((k, i) => <Chip key={i} k={k} />)}</View>
          </View>
          <View style={{ height: 34, alignItems: 'center', justifyContent: 'center' }}>
            {flashText ? <Pop k={`${s.i}-${s.k}`} shake={s.flash === 'W'}><Text accessibilityLiveRegion="polite" style={{ fontSize: 26, fontWeight: '900', letterSpacing: 3, color: s.flash === 'W' ? (inn1 ? color.danger : color.action) : color.coins }}>{flashText}</Text></Pop> : null}
          </View>
          <View accessibilityLiveRegion="polite" style={{ gap: 4, height: 118, overflow: 'hidden' }}>
            {s.feed.slice(0, 5).map((f, i) => (
              <Text key={`${s.feed.length}-${i}`} numberOfLines={2} style={{ color: i === 0 ? color.text : color.textMuted, opacity: 1 - i * 0.16, fontSize: 13, fontWeight: i === 0 ? '800' : '600' }}>{f.t}</Text>
            ))}
          </View>
        </View>
      )}

      </ScrollView>

      <View style={{ padding: 14, paddingBottom: 16, gap: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: 'rgba(7,11,26,0.95)', borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.12)', minHeight: 250 }}>
        {s.phase === 'decide' ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: color.text, fontSize: 18, fontWeight: '900' }}>{`OVER ${step.over} · ${inn1 ? 'YOUR CALL' : 'BOWLING PLAN'}`}</Text>
              <View accessible accessibilityLabel={`${s.sec} seconds left`} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,154,60,0.14)', borderWidth: 1, borderColor: color.live }}>
                <Text style={[{ color: color.live, fontWeight: '900', fontSize: 14 }, num]}>{s.sec}s</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {opts.map((o) => (
                <Pressable key={o.key} onPress={() => { haptic('tap'); d({ t: 'lock', c: o.key }); }} accessibilityRole="button" accessibilityLabel={`${o.key}. ${o.hint}. Locks in now.`} style={{ flexBasis: '48%', flexGrow: 1, minHeight: 64, padding: 10, borderRadius: 14, gap: 2, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.14)' }}>
                  <Text style={{ color: color.text, fontSize: 16, fontWeight: '900' }}>{o.key}</Text>
                  <Text style={{ color: color.textMuted, fontSize: 12, fontWeight: '600' }}>{o.hint}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={{ color: color.textFaint, fontSize: 12, fontWeight: '600' }}>If the timer ends, your saved plan ({inn1 ? 'Balanced' : 'Spin'}) is used. No ads or purchases here.</Text>
          </>
        ) : s.phase === 'break' ? (
          <>
            <Text style={{ color: color.text, fontSize: 20, fontWeight: '900' }}>{`${ss.clubName} ${s.my.runs}/${s.my.w}`}</Text>
            <Text style={{ color: color.textMuted, fontSize: 14, fontWeight: '600' }}>{`${opp} need ${s.my.runs + 1 - START.oppRuns} off the last 24 balls (${START.oppRuns}/${START.oppWkts} after 16). Set your bowling plans.`}</Text>
            <PressScale buzz="good" onPress={() => d({ t: 'chase' })} accessibilityRole="button" accessibilityLabel="Start the defence" style={{ minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.action, boxShadow: `0 6px 0 #233A9E, 0 0 28px ${GLOW}` }}>
              <Text style={{ color: color.actionText, fontSize: 16, fontWeight: '900', letterSpacing: 1 }}>DEFEND THE TOTAL</Text>
            </PressScale>
          </>
        ) : s.phase === 'done' ? (
          <>
            <Text style={{ color: s.won ? color.action : color.danger, fontSize: 24, fontWeight: '900' }}>{s.won ? 'YOU WON!' : 'SO CLOSE'}</Text>
            <Text style={{ color: color.textMuted, fontSize: 14, fontWeight: '600' }}>{`${ss.clubName} ${s.my.runs}/${s.my.w} · ${opp} ${s.opp.runs}/${s.opp.w}`}</Text>
            <PressScale buzz="big" onPress={finish} accessibilityRole="button" accessibilityLabel="See result" style={{ minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.action, boxShadow: `0 6px 0 #233A9E, 0 0 28px ${GLOW}` }}>
              <Text style={{ color: color.actionText, fontSize: 16, fontWeight: '900', letterSpacing: 1 }}>SEE RESULT</Text>
            </PressScale>
          </>
        ) : (
          <>
            <Text style={{ color: color.text, fontSize: 18, fontWeight: '900' }}>{`OVER ${step.over} IN PLAY`}</Text>
            <Text style={{ color: color.textMuted, fontSize: 13, fontWeight: '600' }}>Your call is locked. Watch it unfold.</Text>
          </>
        )}
      </View>
    </View>
  );
}
