"""Engine v9 (candidate): v8 plus the remaining spec 16 rule gaps. v3 to v8 stay frozen. Each change has a switch
so its effect can be measured alone (dev/engine_v9_evidence.py); all switches are on in v9 and frozen with it.
- RUN_OUT_V2: a run out can cost either batter and can come after completed runs. Who is out and how many runs were
  completed first follow Cricsheet T20 ball-by-ball data for 2023-24 (the training years of cricket-baseline.json):
  the non-striker was out in 49 of 107 run outs; on the ball of a run out 0 runs were completed 55 times, 1 run 47
  times and 2 runs twice. The runs count for the striker, the bowler and the team. A chase never passes its target
  on a run-out ball (the completed runs stop one short), so a match cannot be won and lost on the same ball.
  The new batter takes the end of the batter who is out. v8 always ran out the striker, with no runs.
- HIT_WICKET_POOLED: hit wicket can happen in any phase, at its pooled training share (1 in about 1,800 dismissals).
  v8 used the per-phase counts, which had no hit wicket outside the death overs.
Not simulated, on purpose: penalty runs (none in 293 matches, 2023-26) and fielding restrictions as a separate rule
(the powerplay restriction is already in the per-phase calibration: 9.08 runs an over in the powerplay in training
against 8.62 in the middle overs).

Engine v8 (candidate): v7 plus the spec 16 fixes. v3 to v7 stay frozen. Each change has its own switch below so its
effect can be measured alone (dev/engine_v8_evidence.py); all switches are on in v8 and frozen with it.
- SPIN_BY_TYPE: a spin-bowling all-rounder bowls as a spinner (shot handling, spin pitch, auto choice). v7 used the role.
- FREE_HIT_RUN_OUTS: on a free hit a batter can still be run out (v7 removed every wicket, including run outs).
- CAPTAINCY: the captain (or vice-captain when the captain is not playing) steadies the XI under pressure: a bounded
  composure nudge from the leader's own composure, fixed at kick-off (same rule as app/engine/captaincy.py, copied
  here so the engine imports only the standard library).
- PART_TIMERS: a batter with bowling 30+ may bowl (same 4-over cap). The XI still needs five frontline bowlers, and
  the automatic choice only turns to a part-timer when its score says so (in practice almost never).
- ADAPTIVE_BOWLING: "adaptive" bowling now reads the match (new ball, death overs, the chase rate).
  In v7 it was the same as "balanced".
- BETTER_IMPACT: the automatic Impact Player swap happens at the start of the second innings: a side batting second
  brings in a batter for a bowler who has finished bowling; a side bowling second brings in a bowler for a player
  who has finished batting. v7's swap sent off batters who had not batted yet and lost 45% against never swapping.
  A side that has finished bowling no longer needs five bowlers or a keeper in its XI (it will not field again).
- Impact Player can be switched off for a whole competition: new_match(..., impact=False).
- SUPER_OVER_V2: the Super Over uses its own context (the tie, not the second innings' wickets and chase), the
  manager's saved Super Over picks (three batters and a bowler) when they are still legal, and records every ball
  as an event for the scorecard.
- Calibration: WICKET_FACTOR .79 -> .77, TAIL_FACTOR .62 -> .40 (wicket weight once seven are down), SCORE_OFFSET .015 -> -.10.
  600 matches: all out 16.0% (v7) -> 7.5% (real 6.4%), first-innings mean 193.8 -> 188.2 (real 186.5).
  Automatic Impact swap vs never swapping: 45.3% (v7) -> 50.8% (dev/engine_v8_evidence.py, 2027-01-02).

Engine v7 (candidate): v6 plus player specialisations (spec section 7). v3 to v6 stay frozen.
Change: players with the same rating now help in different situations. Each player gets up to two batting and two
bowling specialisations, derived only from the attributes in the match snapshot (the shape of the player, not the
overall rating) plus the permanent bowling type. Each one shifts that player's ball outcomes a little in the phase
or matchup it is named after (for example a death-over specialist concedes fewer boundaries in overs 16 to 20).
A per-phase counterweight keeps league-wide scoring and wicket rates on the v6 calibration, so specialisations
move value between situations instead of adding runs. The adaptive bowler choice also prefers bowlers whose
specialisation fits the phase. No extra random numbers are drawn: with SPECIALISATIONS off, v7 replays exactly as
v6 (pinned by tests). Not wired into any match until the default-off engine_v7 flag is accepted.

Engine v6 (candidate): v5 with a platform-independent surface draw. v3, v4 and v5 stay frozen.
Change: the pitch surface uses an Irwin-Hall normal (sum of 12 uniforms) instead of random.gauss. gauss calls libm cos/log/sqrt,
whose last-bit rounding differs between macOS and Linux (golden seed 343). random() is pure arithmetic, so the stream is identical everywhere.
Everything else is v5. Not wired into any match until the default-off engine_v6 flag is accepted.

Engine v5 (candidate): v4 plus a powerplay-aware adaptive batting default, kept as a separate version so v3 and v4 stay frozen.
Change: the adaptive batting default attacks in the first 30% of the innings (the powerplay) while at most 2 wickets are down.
Reason: against v4's adaptive default, a scripted manager (attack overs 1-6 and 16-20, balanced between, bowling defend) won 63.8%
(69.8% on v3, 300 seed pairs). With this rule the same script wins about 51%. Explicit batting intents are unchanged, as is the
random stream. Not wired into any match until golden fixtures and the default-off engine_v5 flag are accepted."""
from __future__ import annotations

import copy
import hashlib
import json
import math
import random
from pathlib import Path

ROLES=['Opener','Opener','Anchor','Middle order','Finisher','Wicketkeeper','Wicketkeeper',
       'All-rounder','All-rounder','All-rounder','Fast bowler','Fast bowler','Fast bowler',
       'Fast bowler','Fast bowler','Spinner','Spinner','Spinner']
FIRST=['Arjun','Kabir','Rohan','Aman','Neel','Dev','Yash','Karan','Nikhil','Raj','Varun','Krish']
LAST=['Mehta','Desai','Rao','Patel','Shah','Singh','Iyer','Joshi','Verma','Roy','Soni','Gupta']
DEFEND_WICKET_RELIEF=1.0
DEFEND_SCALE=0.35
MODES={'safe':-.65,'balanced':0,'attack':.75}
CALIBRATION=json.loads((Path(__file__).parent/'cricket-baseline.json').read_text())['training']['phase']
OUTCOMES=[0,1,2,3,4,6,-1,'B','LB']
def phase_stats(over):return CALIBRATION['powerplay' if over<6 else 'middle' if over<15 else 'death']
# Tuned with 2023–24 training data only; holdouts are not used to fit.
SCORE_OFFSET=-.10  # v8 refit (v7 .015): see dev/engine_v8_evidence.py
SURFACE_SD=.36
WICKET_FACTOR=.77
TAIL_FACTOR=.40  # wicket weight once 7 are down: tails hang on more, so fewer all-out innings
# ---- v8 switches (frozen with this version; a change means a new version) ----
SPIN_BY_TYPE=True
FREE_HIT_RUN_OUTS=True
CAPTAINCY=True
PART_TIMERS=True
ADAPTIVE_BOWLING=True
BETTER_IMPACT=True
SUPER_OVER_V2=True
RUN_OUT_V2=True
HIT_WICKET_POOLED=True
RUN_OUT_RUNS=((0,1,2),(55,47,2))  # runs completed on a run-out ball, Cricsheet 2023-24 (legal balls)
NON_STRIKER_RUN_OUT=49/107  # share of run outs where the non-striker is out, Cricsheet 2023-24
PART_TIME_MIN=30
CAPTAIN_MAX=6
CAPTAIN_PER_POINT=.5

def portable_normal(r,sd):
    """Approximately N(0,sd): Irwin-Hall n=12 has mean 6 and variance 1; only additions, so bit-identical on every platform."""
    return (sum(r.random() for _ in range(12))-6.0)*sd
def clamp(x,a,b): return max(a,min(b,x))
def random_for(seed,key):
    return random.Random(int.from_bytes(hashlib.sha256(f'{seed}:{key}'.encode()).digest()[:8],'big'))
def make_player(pid,role,seed):
    r=random_for(seed,pid)
    rating=r.randint(64,80)
    bat=rating if role in ROLES[:7] or role=='All-rounder' else r.randint(25,48)
    bowl=rating if role in ('Fast bowler','Spinner','All-rounder') else r.randint(15,38)
    age=r.randint(18,34)
    return dict(id=str(pid),name=r.choice(FIRST)+' '+r.choice(LAST),role=role,age=age,
      batting=bat,bowling=bowl,fielding=r.randint(62,82),pace_handling=int(clamp(bat+r.randint(-8,8),0,99)),
      spin_handling=int(clamp(bat+r.randint(-8,8),0,99)),power=int(clamp(bat+r.randint(-8,8),0,99)),
      accuracy=int(clamp(bowl+r.randint(-7,7),0,99)),composure=r.randint(62,82),form=0,
      rating=rating,potential=min(99,rating+r.randint(2,16)),xp={},growth=0,retire_age=r.randint(35,41))
def squad(prefix,seed):
    return [make_player(f'{prefix}-{i+1}',role,seed) for i,role in enumerate(ROLES)]
# ---- Specialisations (rule "spec-v1"; frozen with this engine version: never edit, add a new version) ----
SPECIALISATIONS=True
PACE_TYPES=('right_arm_fast','left_arm_fast','right_arm_medium')
SPIN_TYPES=('off_spin','leg_spin','left_arm_orthodox','left_arm_wrist')
def bowl_style(p):
    """The permanent bowling type. Same rule as the players.bowl_style column (migration 0037): md5 of the id."""
    if 'bowl_style' in p:return p['bowl_style']
    b=hashlib.md5(str(p['id']).encode()).digest()[1]
    if p['role']=='Fast bowler':return 'left_arm_fast' if b<64 else 'right_arm_fast' if b<200 else 'right_arm_medium'
    if p['role']=='Spinner':return 'off_spin' if b<90 else 'leg_spin' if b<170 else 'left_arm_orthodox' if b<235 else 'left_arm_wrist'
    if p['role']=='All-rounder':
        return ('right_arm_medium' if b<90 else 'right_arm_fast' if b<130 else 'off_spin' if b<190
                else 'left_arm_orthodox' if b<225 else 'leg_spin')
    return None
def bowl_kind(p):
    st=bowl_style(p)
    return 'pace' if st in PACE_TYPES else 'spin' if st in SPIN_TYPES else None
def specialisations(p):
    """(batting, bowling, all_rounder) labels for one player, strongest first. Pure function of the snapshot."""
    role=p['role'];bat=p['batting'];bowl=p['bowling'];pw=p['power'];co=p['composure']
    ph=p['pace_handling'];sh=p['spin_handling'];acc=p['accuracy'];st=bowl_style(p);kind=bowl_kind(p)
    b=[]
    if bat>=50:
        if role=='Opener':b.append((20,'opener'))
        if pw-bat>=4 and ph>=bat-2:b.append((pw-bat,'powerplay_aggressor'))
        if co>=74 and pw<=bat:b.append((co-70,'anchor'))
        if role in ('Middle order','Anchor','Wicketkeeper','All-rounder') and sh>=bat+2:b.append((sh-bat,'middle_order'))
        if sh-ph>=6:b.append((sh-ph,'spin_specialist'))
        if ph-sh>=6:b.append((ph-sh,'pace_specialist'))
        if role in ('Finisher','Middle order','All-rounder','Wicketkeeper') and pw>=bat+2 and co>=70:
            b.append((pw-bat+(co-70)/2,'finisher'))
        if role=='Wicketkeeper' and bat>=66:b.append((9,'keeper_batter'))
    w=[]
    if role in ('Fast bowler','Spinner','All-rounder') and bowl>=50:
        if kind=='pace' and acc>=bowl+2:w.append((acc-bowl,'new_ball'))
        if st in ('left_arm_fast','right_arm_medium') and acc>=bowl-3:w.append((5+(acc-bowl)/2,'swing'))
        if bowl-acc>=4:w.append((bowl-acc,'strike'))
        if st in ('right_arm_fast','left_arm_fast') and bowl>=acc:w.append((3+bowl-acc,'fast'))
        if (kind=='spin' or st=='right_arm_medium') and acc>=bowl:w.append((3+acc-bowl,'controller'))
        if kind=='spin' and (st in ('leg_spin','left_arm_wrist') or bowl>=acc+3):w.append((4+max(0,bowl-acc),'attacking_spinner'))
        if acc-bowl>=5:w.append((acc-bowl,'economical'))
        if kind=='pace' and acc>=bowl+1 and co>=74:w.append((acc-bowl+(co-70)/2,'death'))
    ar=[]
    if role=='All-rounder':
        # lean: batting side (batting plus power and shot handling) against bowling side (bowling plus accuracy)
        lean=(bat+(pw+ph+sh)/3)/2-(bowl+acc)/2
        if lean>=3:ar.append('batting_all_rounder')
        elif lean<=-3:ar.append('bowling_all_rounder')
        if kind:ar.append(kind+'_bowling_all_rounder')
    top=lambda xs:[n for _,n in sorted(xs,key=lambda x:(-x[0],x[1]))[:2]]
    return top(b),top(w),ar
# Logit shifts on [dot, 1, 2, 3, 4, 6, wicket] when the named situation applies. Phases: P overs 1-6, M 7-15, D 16-20.
# Batting shifts help the batter; bowling shifts are from the bowler's side (fewer boundaries, more wickets).
BAT_EFFECTS={
 'opener':('P',None,dict(wicket=-.12)),
 'powerplay_aggressor':('P',None,dict(boundary=.12,wicket=.03)),
 'anchor':('M',None,dict(wicket=-.12,boundary=-.04,single=.04)),
 'middle_order':('M',None,dict(single=.08,two=.08,dot=-.06)),
 'spin_specialist':(None,'spin',dict(boundary=.08,wicket=-.06)),
 'pace_specialist':(None,'pace',dict(boundary=.08,wicket=-.06)),
 'finisher':('D',None,dict(boundary=.12,wicket=-.05)),
 'keeper_batter':('M',None,dict(dot=-.05,single=.05)),
}
BOWL_EFFECTS={
 'new_ball':('P',dict(wicket=.12,boundary=-.05)),
 'swing':('P',dict(wicket=.14,boundary=.04)),
 'strike':(None,dict(wicket=.08,boundary=.04)),
 'fast':(None,dict(dot=.05,boundary=.02)),
 'controller':('M',dict(boundary=-.10,single=.05)),
 'attacking_spinner':('M',dict(wicket=.12,boundary=.05)),
 'economical':(None,dict(boundary=-.07,wicket=-.04)),
 'death':('D',dict(boundary=-.12,wicket=.03)),
}
# League-wide counterweight per phase (fitted by scripts/specialisation_balance.py) so totals stay on v6.
# Fitted by scripts/specialisation_balance.py fit 4000 (4 rounds): keeps league-wide runs and wickets per phase on v6.
COUNTERWEIGHT={'P':{'boundary':-0.0263,'wicket':0.0229},'M':{'boundary':0.0187,'wicket':0.0061},'D':{'boundary':0.0019,'wicket':-0.0191}}
BOWLER_PHASE_BONUS=4
DEATH_RESERVE=3
def phase_code(over):return 'P' if over<6 else 'M' if over<15 else 'D'
def specialisation_shift(bat,bowl,over):
    """Per-outcome logit shifts for this ball: [dot,1,2,3,4,6,wicket]."""
    out=[0.0]*7
    if not SPECIALISATIONS:return out
    ph=phase_code(over);vs=bowl_kind(bowl) or ('spin' if bowl['role']=='Spinner' else 'pace')
    def add(d,sign=1):
        out[0]+=sign*d.get('dot',0);out[1]+=sign*d.get('single',0);out[2]+=sign*d.get('two',0)
        out[4]+=sign*d.get('boundary',0);out[5]+=sign*d.get('boundary',0);out[6]+=sign*d.get('wicket',0)
    for name in specialisations(bat)[0]:
        when,against,d=BAT_EFFECTS[name]
        if (when is None or when==ph) and (against is None or against==vs):add(d)
    for name in specialisations(bowl)[1]:
        when,d=BOWL_EFFECTS[name]
        if when is None or when==ph:add(d)
    add(COUNTERWEIGHT[ph])
    return out
def is_bowler(p):return p['role'] in ('Fast bowler','Spinner','All-rounder')
def is_part_timer(p):return PART_TIMERS and not is_bowler(p) and p['bowling']>=PART_TIME_MIN
def can_bowl(p):return is_bowler(p) or is_part_timer(p)
def kind_of(p):
    """'spin' or 'pace' for the ball model. v8 uses the bowling type, so a spin-bowling all-rounder is a spinner."""
    if SPIN_BY_TYPE:return bowl_kind(p) or ('spin' if p['role']=='Spinner' else 'pace')
    return 'spin' if p['role']=='Spinner' else 'pace' if p['role']=='Fast bowler' else None
DISMISSALS=['caught','bowled','lbw','stumped','run out','caught and bowled','hit wicket']
def _pooled_share(kind):
    tot=sum(c.get('dismissal:'+k,0) for c in CALIBRATION.values() for k in DISMISSALS)
    return sum(c.get('dismissal:'+kind,0) for c in CALIBRATION.values())/max(1,tot)
HIT_WICKET_SHARE=_pooled_share('hit wicket')
def dismissal_weights(c):
    """Weights for DISMISSALS in one phase. v9: hit wicket at its pooled share in every phase (see HIT_WICKET_POOLED)."""
    w=[c.get('dismissal:'+k,0) for k in DISMISSALS]
    if HIT_WICKET_POOLED:w[6]=HIT_WICKET_SHARE*sum(w[:6])/(1-HIT_WICKET_SHARE)
    return w
def run_out_detail(r,room):
    """(runs completed, non-striker out?) for a run out. room: runs the batting side may add before the target is
    reached (None when not chasing). Two draws from the ball's own stream, only when RUN_OUT_V2 is on."""
    ran=r.choices(*RUN_OUT_RUNS)[0]
    if room is not None:ran=max(0,min(ran,room))
    return ran,r.random()<NON_STRIKER_RUN_OUT
def run_out_share(c):
    kinds=DISMISSALS
    return c.get('dismissal:run out',0)/max(1,sum(c.get('dismissal:'+k,0) for k in kinds))
def leader(team):
    """The captain if in the XI, else the vice-captain if in the XI, else nobody. The two never stack."""
    xi=set(team['xi'])
    return next((x for x in (team.get('captain_id'),team.get('vice_id')) if x is not None and x in xi),None)
def captain_nudge(p):return max(-CAPTAIN_MAX,min(CAPTAIN_MAX,round((p['composure']-70)*CAPTAIN_PER_POINT)))
def still_to_field(s,side):
    """False once the side's bowling innings is complete: it will not field again in this match."""
    return not any(x['bowl']==side and x['complete'] for x in s['innings'])
def default_lineup(players):
    byrole=lambda role:sorted([p for p in players if p['role']==role],key=lambda p:-p['rating'])
    xi=[*byrole('Opener')[:2],*byrole('Anchor')[:1],*byrole('Middle order')[:1],
        *byrole('Wicketkeeper')[:1],*byrole('All-rounder')[:2],*byrole('Fast bowler')[:2],*byrole('Spinner')[:2]]
    ids={p['id'] for p in xi}
    # Fill required bowling slots before general selection, including unusual role mixes.
    for p in sorted(players,key=lambda p:(-p['bowling'],p['id'])):
        if len(xi)>=11 or sum(map(is_bowler,xi))>=5:break
        if p['id'] not in ids and is_bowler(p):xi.append(p);ids.add(p['id'])
    xi+=sorted([p for p in players if p['id'] not in ids],key=lambda p:(-p['rating'],p['id']))[:11-len(xi)]
    ids={p['id'] for p in xi}
    # Keep strongest opening/keeping/batting roles first, rather than database row order.
    order={'Opener':0,'Anchor':1,'Middle order':2,'Wicketkeeper':3,'Finisher':4,'All-rounder':5,'Fast bowler':6,'Spinner':6}
    xi.sort(key=lambda p:(order.get(p['role'],7),-p['batting'],p['id']))
    return [p['id'] for p in xi], [p['id'] for p in sorted(players,key=lambda p:(-p['rating'],p['id'])) if p['id'] not in ids][:5]
def valid_xi(players,ids,bench):
    selected=[p for p in players if p['id'] in ids]
    return len(ids)==11 and len(set(ids))==11 and len(selected)==11 and len(set(bench))==len(bench)==5 and not set(ids)&set(bench) and set(bench)<= {p['id'] for p in players} and any(p['role']=='Wicketkeeper' for p in selected) and sum(map(is_bowler,selected))>=5

def new_match(mid,home,away,seed,playoff=False,impact=True):
    teams=[]
    for team in (home,away):
        xi,bench=team.get('xi'),team.get('bench')
        if not xi or not valid_xi(team['players'],xi,bench or []):xi,bench=default_lineup(team['players'])
        if not valid_xi(team['players'],xi,bench): raise ValueError('No legal XI and five reserves')
        t=dict(id=team['id'],name=team['name'],players={p['id']:copy.deepcopy(p) for p in team['players']},xi=xi[:],order=xi[:],bench=bench[:],impact_used=False,plan={'bat':'adaptive','bowl':'adaptive','impact':'manual'},mode='auto')
        if CAPTAINCY:
            lead=leader({'xi':xi,'captain_id':team.get('captain_id'),'vice_id':team.get('vice_id')})
            t['captain']=lead
            if lead is not None:
                # Fixed before the first ball from the snapshot alone: no random number is drawn.
                n=captain_nudge(t['players'][lead])
                for x in xi:t['players'][x]['composure']=max(0,min(99,t['players'][x]['composure']+n))
        teams.append(t)
    toss=random_for(seed,'toss').randrange(2)
    # Automatic toss preference uses the same pre-match information.
    pitch=random_for(seed,'pitch').choice(['balanced','pace','spin'])
    first=toss if pitch=='spin' else 1-toss
    state=dict(id=mid,seed=seed,pitch=pitch,surface=clamp(portable_normal(random_for(seed,'surface'),SURFACE_SD),-1.4,1.4),toss=toss,teams=teams,first=first,innings=[],phase='live',playoff=playoff,events=[],sequence=0,winner=None,reason=None,impact_enabled=bool(impact))
    start_innings(state,first)
    return state
def start_innings(s,bat):
    order=s['teams'][bat]['order'][:]
    s['innings'].append(dict(bat=bat,bowl=1-bat,runs=0,wickets=0,balls=0,extras=0,
        striker=order[0],non_striker=order[1],remaining=order[2:],batters={},bowlers={},last_bowler=None,
        bowler=None,free_hit=False,complete=False,overs=[]))
def player(s,side,pid):return s['teams'][side]['players'][pid]
def current(s):return s['innings'][-1]
def target(s):return s['innings'][0]['runs']+1 if len(s['innings'])==2 else None
def batter_stats(i,p):return i['batters'].setdefault(p,dict(runs=0,balls=0,fours=0,sixes=0,out=False))
def bowler_stats(i,p):return i['bowlers'].setdefault(p,dict(balls=0,runs=0,wickets=0))
def eligible_bowlers(s):
    i=current(s);t=s['teams'][i['bowl']]
    caps={p:(24-i['bowlers'].get(p,{}).get('balls',0))//6 for p in t['xi'] if can_bowl(t['players'][p])}
    remaining=20-i['balls']//6
    def feasible(pid):
        c=caps.copy();c[pid]-=1;last=pid
        for _ in range(remaining-1):
            options=[p for p in c if c[p]>0 and p!=last]
            if not options:return False
            last=max(options,key=lambda p:c[p]);c[last]-=1
        return True
    return [p for p in caps if caps[p]>0 and p!=i['last_bowler'] and feasible(p)]
def choose_bowler(s,intent='adaptive'):
    i=current(s); eligible=eligible_bowlers(s)
    if not eligible:raise ValueError('No legal bowler')
    phase=i['balls']//6
    # Prioritize fully legal rotation; reserve death specialists in early overs.
    def score(pid):
        p=player(s,i['bowl'],pid);used=i['bowlers'].get(pid,{}).get('balls',0)
        k=kind_of(p)
        base=p['bowling'] + (p['accuracy']-p['bowling'])*(.35 if intent in ('defend','safe') else .12) + (5 if s['pitch']=='spin' and k=='spin' else 0) - used*.65 + (3 if phase>=16 and (k=='pace' if SPIN_BY_TYPE else p['role']=='Fast bowler') else 0)
        if not SPECIALISATIONS:return base
        specs=specialisations(p)[1];ph=phase_code(phase)
        fit=any(BOWL_EFFECTS[n][0]==ph for n in specs)
        # keep at least two overs of a death specialist for overs 16-20
        keep='death' in specs and ph!='D' and (24-used)//6<=2
        return base+(BOWLER_PHASE_BONUS if fit else 0)-(DEATH_RESERVE if keep else 0)
    return max(eligible,key=score)
POWERPLAY_ATTACK_UNTIL=0.30
POWERPLAY_MAX_WICKETS=2
def auto_bat(s):
    i=current(s);phase=i['balls']/120; need=target(s)
    if need:
        required=(need-i['runs'])*6/max(1,120-i['balls'])
        if required>10.8 and phase>=.35 and i['wickets']<7:return 'attack'
        if required<5.5 and i['wickets']>=3:return 'safe'
    if i['wickets']>=6 and phase<.75:return 'safe'
    if phase<POWERPLAY_ATTACK_UNTIL and i['wickets']<=POWERPLAY_MAX_WICKETS:return 'attack'
    if phase>=.80 and i['wickets']<=7:return 'attack'
    return 'balanced'
def auto_bowl(s):
    """What "adaptive" bowling does this over, from the public score only (no future ball is looked at)."""
    i=current(s);over=i['balls']//6;need=target(s)
    if need:
        required=(need-i['runs'])*6/max(1,120-i['balls'])
        if required>=ADAPT_SQUEEZE_RR:return 'defend'   # they must hit out: deny boundaries, wickets follow
        if required<=ADAPT_ATTACK_RR and over>=6:return 'attack'  # runs alone will not win it: take wickets
    if over<ADAPT_NEW_BALL_OVERS:return 'attack'
    if over>=ADAPT_DEATH_FROM:return 'defend'
    return 'balanced'
ADAPT_SQUEEZE_RR=11.0
ADAPT_ATTACK_RR=7.0
ADAPT_NEW_BALL_OVERS=2
ADAPT_DEATH_FROM=16
def context(s):
    """The ball model's view of the match: over, wickets, free hit, attack streak, fielding side and chase."""
    i=current(s);need=target(s)
    return dict(balls=i['balls'],wickets=i['wickets'],free_hit=i['free_hit'],attack_streak=i.get('attack_streak',0),
                bowl=i['bowl'],need=(need-i['runs']) if need else None,balls_left=120-i['balls'])
def outcome_weights(s,bat,bowl,bat_intent,bowl_intent,ctx=None):
    i=ctx or context(s); phase=i['balls']//6
    kind=kind_of(bowl)
    handling=bat['spin_handling'] if kind=='spin' else bat['pace_handling']
    edge=clamp(((bat['batting']*.55+handling*.25+bat['power']*.2)-(bowl['bowling']*.7+bowl['accuracy']*.3))/30,-1.2,1.2)
    if SPIN_BY_TYPE:pitch=(.12 if (s['pitch']=='spin' and kind=='spin') or (s['pitch']=='pace' and kind=='pace') else 0)
    else:pitch=(.12 if (s['pitch']=='spin' and bowl['role']=='Spinner') or (s['pitch']=='pace' and bowl['role']=='Fast bowler') else 0)
    aggression=MODES.get(bat_intent,0); streak=max(0,i.get('attack_streak',0)-2) if bat_intent=='attack' else 0
    fatigue=min(.40,streak*.06)
    pressure=1 if bowl_intent=='attack' else -.65 if bowl_intent=='defend' else 0
    wk_pressure=pressure
    if pressure<0: pressure*=DEFEND_SCALE
    phase_boost=0
    fielding=sum(player(s,i['bowl'],x)['fielding'] for x in s['teams'][i['bowl']]['xi'])/11
    stress=clamp((i['wickets']-3)/7+max(0,(i['need'] or 0)*6/max(1,i['balls_left'])-9)/10,0,1)
    composure=(bat['composure']-70)/30*stress
    edge=clamp(edge+composure*.20+(70-fielding)/100,-1.2,1.2)
    surface=s.get('surface',0)+SCORE_OFFSET+(.09 if phase<6 else -.04 if phase<15 else -.29)
    # Log-linear weights; normalization ensures sum=1. Higher aggression raises both boundaries and wickets.
    c=phase_stats(phase)
    weights=[c[str(v)] for v in (0,1,2,3,4,6)]+[c['W']*WICKET_FACTOR*(TAIL_FACTOR if i['wickets']>=7 else 1),c['bye'],c['legbye']]
    logits=[-.25*edge-.20*aggression-.10*pressure-.35*surface, .04*edge-.12*aggression,.12*edge,
            .05*edge,.35*edge+.48*aggression+phase_boost+.13*pressure+.55*surface-.19*fatigue,.40*edge+.65*aggression+phase_boost+.17*pressure+.7*surface-.23*fatigue,
            -.50*edge+.63*aggression+.18*(wk_pressure if wk_pressure>0 else wk_pressure*DEFEND_WICKET_RELIEF)+pitch-.25*surface+fatigue,0,0]
    if SPECIALISATIONS:
        logits=[z+d for z,d in zip(logits,specialisation_shift(bat,bowl,phase))]+logits[7:]
    if i['free_hit']:
        # A free hit protects against every dismissal except a run out (and two rarer ones the model does not draw).
        weights[6]=weights[6]*run_out_share(c) if FREE_HIT_RUN_OUTS else 0
    raw=[w*math.exp(z) for w,z in zip(weights,logits)]
    return [x/sum(raw) for x in raw]
def impact(s,side,incoming,outgoing):
    t=s['teams'][side];i=current(s)
    if not s.get('impact_enabled',True):raise ValueError('Impact Player is off in this competition')
    if s['phase']!='live' or i['balls']%6 or t['impact_used'] or incoming not in t['bench'] or outgoing not in t['xi']:
        raise ValueError('Impact substitution not legal now')
    if i['bat']==side and outgoing in (i['striker'],i['non_striker']):raise ValueError('Active batter cannot be replaced')
    xi=[incoming if x==outgoing else x for x in t['xi']]
    # A side that will still field needs a keeper and five bowlers; one that has finished bowling does not (v8).
    if (not BETTER_IMPACT or still_to_field(s,side)) and (not any(player(s,side,x)['role']=='Wicketkeeper' for x in xi) or sum(is_bowler(player(s,side,x)) for x in xi)<5):raise ValueError('Substitution invalidates squad balance')
    old=t['xi'];t['xi']=xi
    if i['bowl']==side and not eligible_bowlers(s):
        t['xi']=old;raise ValueError('Substitution leaves no feasible bowling rotation')
    t['impact_used']=True
    own_innings=next((x for x in s['innings'] if x['bat']==side),None)
    if not own_innings:
        t['order']=[incoming if x==outgoing else x for x in t['order']]
    elif outgoing in own_innings['remaining']:
        own_innings['remaining']=[incoming if x==outgoing else x for x in own_innings['remaining']]
    s['sequence']+=1;s['events'].append(dict(seq=s['sequence'],type='impact',side=side,incoming=incoming,outgoing=outgoing))
def extras_rate(s,bowler,bowl_mode):
    c=phase_stats(current(s)['balls']//6)
    total=c['deliveries'];factor=clamp(1+(70-bowler['accuracy'])*.013+({'attack':.08,'defend':-.08}.get(bowl_mode,0)),.65,1.45)
    return c['wide']/total*factor,c['no_ball']/total*factor
def innings_finished(s):
    i=current(s); return i['balls']>=120 or i['wickets']>=10 or (target(s) is not None and i['runs']>=target(s))
def finish_innings(s):
    i=current(s);i['complete']=True
    if len(s['innings'])==1:start_innings(s,1-i['bat']);return
    a,b=s['innings'];s['phase']='complete'
    if a['runs']>b['runs']:s['winner']=a['bat'];s['reason']=f"{a['runs']-b['runs']} runs"
    elif b['runs']>a['runs']:s['winner']=b['bat'];s['reason']=f"{10-b['wickets']} wickets"
    else:
        s['reason']='Tie'
        if s['playoff'] and SUPER_OVER_V2:super_over(s)
        elif s['playoff']:
            # Game-specific one-over tiebreak: three nominated automatic batters,
            # two wickets, legal deliveries, strike rotation, free hits and chambered chase.
            rounds=[];dismissed=[set(),set()];previous_bowler=[None,None]
            for j in range(32):
                scores=[0,0];first=1-s['first'] if j%2==0 else s['first']
                for idx in (first,1-first):
                    r=random_for(s['seed'],f'super:{j}:{idx}')
                    batters=sorted([x for x in s['teams'][idx]['xi'] if x not in dismissed[idx]],key=lambda x:-player(s,idx,x)['batting'])[:3]
                    if len(batters)<3:s['phase']='needs_replay';s['reason']='Insufficient eligible tie-break batters';return
                    bowler=max((player(s,1-idx,x) for x in s['teams'][1-idx]['xi'] if is_bowler(player(s,1-idx,x)) and x!=previous_bowler[1-idx]),key=lambda p:p['bowling'])
                    previous_bowler[1-idx]=bowler['id'];runs=wk=balls=attempts=0;striker,non=batters[:2];free_hit=False
                    while balls<6 and wk<2 and (idx==first or runs<=scores[first]):
                        attempts+=1
                        extra=r.random() if attempts<50 else 1
                        if extra<.027:
                            runs+=1
                            if extra>=.021:free_hit=True
                            continue
                        prob=outcome_weights(s,player(s,idx,striker),bowler,'attack','balanced')
                        if free_hit:prob[6]=0
                        v=r.choices(OUTCOMES,prob)[0]
                        if v in ('B','LB'):v=1
                        balls+=1;free_hit=False
                        if v==-1:
                            wk+=1;dismissed[idx].add(striker)
                            if wk<2:striker=batters[2]
                        else:
                            runs+=v
                            if v%2:striker,non=non,striker
                    scores[idx]=runs
                rounds.append(scores)
                if scores[0]!=scores[1]: s['winner']=int(scores[1]>scores[0]);s['reason']='Super Over';break
            s['super_overs']=rounds
            if s['winner'] is None:s['phase']='needs_replay';s['reason']='Unresolved Super Over'
SUPER_OVER_ROUNDS=32
def super_over_picks(s,side,dismissed,banned_bowler):
    """(three batters, bowler id) for one Super Over. The saved picks are used while still legal: batters in the XI
    and not out in an earlier Super Over, a bowler in the XI who can bowl and did not bowl the previous one. Gaps are
    filled automatically (best batting; best bowling)."""
    t=s['teams'][side];opp=1-side;o=s['teams'][opp]
    mine=(t['plan'].get('super_over') or {})
    bats=[x for x in (mine.get('batters') or []) if x in t['xi'] and x not in dismissed][:3]
    for x in sorted([x for x in t['xi'] if x not in dismissed and x not in bats],key=lambda x:(-player(s,side,x)['batting'],x)):
        if len(bats)>=3:break
        bats.append(x)
    theirs=(o['plan'].get('super_over') or {}).get('bowler')
    ok=lambda x:x in o['xi'] and can_bowl(player(s,opp,x)) and x!=banned_bowler
    bowler=theirs if theirs and ok(theirs) else max((x for x in o['xi'] if is_bowler(player(s,opp,x)) and x!=banned_bowler),key=lambda x:(player(s,opp,x)['bowling'],x),default=None)
    return bats,bowler
def super_over(s):
    """Knockout tie-break. Each round: both sides face one over (three batters, two wickets), the side batting first
    in the match bats second in the Super Over, and the chase stops once it passes. Its own context: the ball model
    sees over 20 with no wickets and, for the chasing side, the runs still needed, never the match's second innings.
    Every ball is an event (type 'super_over'). A tie goes to another round with fresh rules for who may play."""
    rounds=[];dismissed=[set(),set()];previous_bowler=[None,None]
    for j in range(SUPER_OVER_ROUNDS):
        scores=[0,0];first=1-s['first'] if j%2==0 else s['first']
        for idx in (first,1-first):
            r=random_for(s['seed'],f'super:{j}:{idx}')
            batters,bowler_id=super_over_picks(s,idx,dismissed[idx],previous_bowler[1-idx])
            if len(batters)<3 or bowler_id is None:
                s['phase']='needs_replay';s['reason']='Insufficient eligible tie-break players';s['super_overs']=rounds;return
            bowler=player(s,1-idx,bowler_id);previous_bowler[1-idx]=bowler_id
            runs=wk=balls=attempts=0;striker,non=batters[:2];free_hit=False
            chasing=idx!=first
            while balls<6 and wk<2 and (not chasing or runs<=scores[first]):
                attempts+=1;dismissal=None;faced=striker
                need=(scores[first]+1-runs) if chasing else None
                extra=r.random() if attempts<50 else 1
                if extra<.027:
                    runs+=1;v='no-ball' if extra>=.021 else 'wide'
                    if v=='no-ball':free_hit=True
                else:
                    ctx=dict(balls=114+balls,wickets=wk,free_hit=free_hit,attack_streak=0,bowl=1-idx,need=need,balls_left=6-balls)
                    prob=outcome_weights(s,player(s,idx,striker),bowler,'attack','balanced',ctx)
                    v=r.choices(OUTCOMES,prob)[0]
                    if v in ('B','LB'):v=1
                    balls+=1
                    if v==-1:
                        c=phase_stats(19)
                        dismissal='run out' if free_hit and FREE_HIT_RUN_OUTS else r.choices(DISMISSALS,dismissal_weights(c))[0]
                        out_id=striker
                        if RUN_OUT_V2 and dismissal=='run out':
                            ran,ns=run_out_detail(r,need-1 if chasing else None)
                            runs+=ran;ends=[striker,non]
                            if ns:out_id=non
                            if ran%2:ends.reverse()
                            if wk+1<2:ends[ends.index(out_id)]=batters[2]
                            striker,non=ends
                        wk+=1;dismissed[idx].add(out_id);v='W'
                        if wk<2 and not (RUN_OUT_V2 and dismissal=='run out'):striker=batters[2]
                    else:
                        runs+=v
                        if v%2:striker,non=non,striker
                    free_hit=False
                s['sequence']+=1
                e=dict(seq=s['sequence'],type='super_over',round=j+1,side=idx,batter=faced,
                       bowler=bowler_id,outcome=v,dismissal=dismissal,runs=runs,wickets=wk,balls=balls)
                if RUN_OUT_V2 and v=='W':e['player_out']=out_id
                s['events'].append(e)
            scores[idx]=runs
        rounds.append(scores)
        if scores[0]!=scores[1]:s['winner']=int(scores[1]>scores[0]);s['reason']='Super Over';break
    s['super_overs']=rounds
    if s['winner'] is None:s['phase']='needs_replay';s['reason']='Unresolved Super Over'
IMPACT_MIN_GAIN=5
def recommend_impact(s,side):
    t=s['teams'][side];i=current(s)
    if not s.get('impact_enabled',True) or t['impact_used'] or t['plan'].get('impact')=='manual':return None
    if BETTER_IMPACT:return _second_innings_swap(s,side)
    batting=i['bat']==side
    if batting and not (i['wickets']>=4 or (target(s) and (target(s)-i['runs'])*6/max(1,120-i['balls'])>10)):return None
    if not batting and i['balls']<72:return None
    candidates=[]
    for incoming in t['bench']:
        pin=player(s,side,incoming)
        for outgoing in t['xi']:
            if batting and outgoing not in i['remaining']:continue
            if not batting and not is_bowler(pin):continue
            pout=player(s,side,outgoing)
            gain=pin['batting']-pout['batting'] if batting else pin['bowling']-pout['bowling']
            if gain<5:continue
            trial=copy.deepcopy(s)
            try:impact(trial,side,incoming,outgoing)
            except ValueError:continue
            candidates.append((gain,incoming,outgoing))
    if candidates:
        _,a,b=max(candidates);return {'incoming':a,'outgoing':b}
def _second_innings_swap(s,side):
    """At the first ball of the second innings only. Batting second: the best bench batter replaces the weakest
    batter still to come (usually a bowler whose overs are done) and comes in next (see _step_over). Bowling second:
    the best bench bowler replaces the weakest frontline bowler (whose batting is over). Deterministic; looks at
    nothing but the squads."""
    i=current(s);t=s['teams'][side]
    if len(s['innings'])!=2 or i['balls']!=0:return None
    batting=i['bat']==side;skill='batting' if batting else 'bowling'
    pool=i['remaining'] if batting else [x for x in t['xi'] if is_bowler(player(s,side,x))]
    candidates=[]
    for incoming in t['bench']:
        pin=player(s,side,incoming)
        if not batting and not is_bowler(pin):continue
        for outgoing in pool:
            gain=pin[skill]-player(s,side,outgoing)[skill]
            if gain<IMPACT_MIN_GAIN:continue
            trial=copy.deepcopy(s)
            try:impact(trial,side,incoming,outgoing)
            except ValueError:continue
            candidates.append((gain,pin[skill],incoming,outgoing))
    if candidates:
        _,_,a,b=max(candidates);return {'incoming':a,'outgoing':b}
    return None
def _step_over(s,commands=None):
    if s['phase']!='live':return s
    commands=commands or {};i=current(s);bat_side,bowl_side=i['bat'],i['bowl']
    bc=commands.get(str(bat_side),{});oc=commands.get(str(bowl_side),{})
    for side,c in ((bat_side,bc),(bowl_side,oc)):
        v=c.get('impact') or (recommend_impact(s,side) if not c else None)
        if v:
            impact(s,side,v['incoming'],v['outgoing'])
            auto=not c.get('impact') or c.get('auto_impact')
            if BETTER_IMPACT and auto and i['bat']==side and v['incoming'] in i['remaining']:
                # the automatic swap sends its batter in next; a manager's own swap keeps their order
                # ('auto_impact': the server worked the automatic swap out itself, e.g. for the overseas rule)
                i['remaining'].remove(v['incoming']);i['remaining'].insert(0,v['incoming'])
    bowling=oc.get('bowler') or choose_bowler(s,oc.get('intent',s['teams'][bowl_side]['plan'].get('bowl','adaptive')))
    if bowling not in eligible_bowlers(s):raise ValueError('Bowler is not eligible')
    # Validate next batter choice without exposing any future outcome.
    next_batter=bc.get('next_batter')
    if next_batter:
        if next_batter not in i['remaining']:raise ValueError('Next batter is not eligible')
        i['remaining'].remove(next_batter);i['remaining'].insert(0,next_batter)
    over_start=i['balls'];i['bowler']=bowling
    bat_mode=bc.get('intent',s['teams'][bat_side]['plan'].get('bat','adaptive'))
    if bat_mode=='adaptive':bat_mode=auto_bat(s)
    if bat_mode not in MODES:raise ValueError('Invalid batting intent')
    i['attack_streak']=i.get('attack_streak',0)+1 if bat_mode=='attack' else 0
    bowl_mode=oc.get('intent',s['teams'][bowl_side]['plan'].get('bowl','adaptive'))
    if bowl_mode not in ('adaptive','balanced','attack','defend','safe'):raise ValueError('Invalid bowling intent')
    if bowl_mode=='safe':bowl_mode='defend'
    if bowl_mode=='adaptive' and ADAPTIVE_BOWLING:bowl_mode=auto_bowl(s)
    attempt=0;summary=[];bowler=player(s,bowl_side,bowling)
    while i['balls']<over_start+6 and not innings_finished(s):
        attempt+=1;s['sequence']+=1;r=random_for(s['seed'],s['sequence'])
        striker=i['striker'];bs=batter_stats(i,striker);bo=bowler_stats(i,bowling)
        extra=r.random() if attempt<50 else 1
        wide_rate,nb_rate=extras_rate(s,bowler,bowl_mode);c=phase_stats(i['balls']//6)
        dismissal=None
        if extra<wide_rate:
            n=1+(r.random()<(c['wide_runs']-c['wide'])/max(1,c['wide']))
            i['runs']+=n;i['extras']+=n;bo['runs']+=n;v='wide'
            if n%2==0:i['striker'],i['non_striker']=i['non_striker'],i['striker']
        elif extra<wide_rate+nb_rate:
            # One penalty plus a plausible contact outcome; expected bat runs fit data.
            hit=r.choices([0,1,2,4,6],[.39,.22,.10,.20,.09])[0]
            i['runs']+=1+hit;i['extras']+=1;bo['runs']+=1+hit;bs['runs']+=hit
            if hit==4:bs['fours']+=1
            if hit==6:bs['sixes']+=1
            if hit%2:i['striker'],i['non_striker']=i['non_striker'],i['striker']
            i['free_hit']=True;v='no-ball'
        else:
            weights=outcome_weights(s,player(s,bat_side,striker),bowler,bat_mode,bowl_mode)
            v=r.choices(OUTCOMES,weights)[0]
            free=i['free_hit']
            i['balls']+=1;bo['balls']+=1;bs['balls']+=1;i['free_hit']=False
            if v==-1:
                dismissal='run out' if free and FREE_HIT_RUN_OUTS else r.choices(DISMISSALS,dismissal_weights(c))[0]
                out_id=striker
                if RUN_OUT_V2 and dismissal=='run out':
                    t=target(s);ran,ns=run_out_detail(r,t-1-i['runs'] if t is not None else None)
                    bs['runs']+=ran;bo['runs']+=ran;i['runs']+=ran
                    ends=[i['striker'],i['non_striker']]
                    if ns:out_id=i['non_striker']
                    if ran%2:ends.reverse()
                    if i['remaining']:ends[ends.index(out_id)]=i['remaining'].pop(0)
                    i['striker'],i['non_striker']=ends
                    outs=batter_stats(i,out_id)
                else:
                    outs=bs
                    if i['remaining']:i['striker']=i['remaining'].pop(0)
                i['wickets']+=1;bo['wickets']+=dismissal!='run out';outs["out"]=True;outs["dismissal"]=dismissal
                v='W'
            elif v in ('B','LB'):
                n=1+(r.random()<(c['bye_runs']-c['bye']-c['legbye'])/max(1,c['bye']+c['legbye']))
                i['runs']+=n;i['extras']+=n
                if n%2:i['striker'],i['non_striker']=i['non_striker'],i['striker']
            else:
                bs['runs']+=v;bo['runs']+=v;i['runs']+=v
                if v==4:bs['fours']+=1
                if v==6:bs['sixes']+=1
                if v%2:i['striker'],i['non_striker']=i['non_striker'],i['striker']
        e=dict(seq=s['sequence'],type='delivery',innings=len(s['innings']),ball=i['balls'],batter=striker,bowler=bowling,outcome=v,dismissal=dismissal,runs=i['runs'],wickets=i['wickets'],bat_intent=bat_mode,bowl_intent=bowl_mode)
        if RUN_OUT_V2 and v=='W':e['player_out']=out_id
        summary.append(v);s['events'].append(e)
    i['overs'].append(dict(bowler=bowling,outcomes=summary,score=f"{i['runs']}/{i['wickets']}"))
    i['last_bowler']=bowling
    if i['balls']%6==0:i['striker'],i['non_striker']=i['non_striker'],i['striker']
    if innings_finished(s):finish_innings(s)
    return s
def step_over(s,commands=None):
    if commands:
        trial=copy.deepcopy(s)
        _step_over(trial,commands)
        s.clear();s.update(trial)
        return s
    return _step_over(s,commands)

def play(s):
    while s['phase']=='live':step_over(s)
    return s
def nrr_parts(i):
    return i['runs'],120 if i['wickets']==10 else i['balls']
def standings(ids,matches):
    rows={p:dict(id=p,played=0,wins=0,losses=0,ties=0,points=0,rf=0,bf=0,ra=0,ba=0,nrr=0) for p in ids}
    for s in matches:
        if s['phase']!='complete' or s.get('playoff'):continue
        for side,t in enumerate(s['teams']):
            q=rows[t['id']];q['played']+=1
            if s['winner'] is None:q['ties']+=1;q['points']+=1
            elif s['winner']==side:q['wins']+=1;q['points']+=2
            else:q['losses']+=1
            a=next(i for i in s['innings'] if i['bat']==side);b=next(i for i in s['innings'] if i['bat']!=side)
            x,y=nrr_parts(a);q['rf']+=x;q['bf']+=y;x,y=nrr_parts(b);q['ra']+=x;q['ba']+=y
    for q in rows.values():q['nrr']=6*q['rf']/q['bf']-6*q['ra']/q['ba'] if q['bf'] and q['ba'] else 0
    return sorted(rows.values(),key=lambda q:(-q['points'],-q['nrr'],-q['wins'],q['id']))
def fixtures(ids):
    if len(ids)%2 or len(ids)<4:raise ValueError('Even number of teams required')
    a=list(ids);out=[]
    for roundno in range(len(a)-1):
        out.append([(a[i],a[-1-i]) for i in range(len(a)//2)])
        a=[a[0],a[-1],*a[1:-1]]
    return out
def training_points(age):return 120 if age<=21 else 100 if age<=25 else 80 if age<=29 else 55 if age<=32 else 35 if age<=35 else 15
def threshold(v):return 60 if v<60 else 100 if v<70 else 150 if v<80 else 225 if v<90 else 350
def train(p,skill,week):
    if skill not in ('batting','bowling','fielding','power','accuracy','spin_handling','pace_handling','composure'):raise ValueError('Unknown skill')
    if p.get('last_training',-1)>=week:return p
    if p.get('cycle')!=week//4:p['cycle']=week//4;p['growth']=0
    x=p.setdefault('xp',{});p['last_training']=week
    if p['growth']>=4 or p[skill]>=p['potential']:return p
    x[skill]=x.get(skill,0)+training_points(p['age'])
    while p[skill]<p['potential'] and p['growth']<4 and x[skill]>=threshold(p[skill]):
        x[skill]-=threshold(p[skill]);p[skill]+=1;p['growth']+=1
    x[skill]=min(x[skill],threshold(p[skill])-1)
    p['rating']=round(p['batting'] if not is_bowler(p) else p['bowling'] if p['role']!='All-rounder' else (p['batting']+p['bowling'])/2)
    return p

def age_player(p,cycle):
    last=p.get('last_age_cycle',cycle)
    if cycle<=last:
        p.setdefault('last_age_cycle',cycle);return p
    for _ in range(cycle-last):
        p['age']+=1
        if p['age']>=30:
            for key in ('power','fielding'):p[key]=max(0,p[key]-1)
            if p['role']=='Fast bowler':p['bowling']=max(0,p['bowling']-1)
        if p['age']>=34:p['batting']=max(0,p['batting']-1)
    p['last_age_cycle']=cycle
    p['rating']=round(p['batting'] if not is_bowler(p) else p['bowling'] if p['role']!='All-rounder' else (p['batting']+p['bowling'])/2)
    return p
