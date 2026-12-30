"""Compare fixed training-data model to unseen-season metrics, no real player names."""
import engine, statistics, json, sys
def simulate(n=600,seed0=90000,mode='adaptive',surface_sd=None,offset=None,wicket=None):
    if surface_sd is not None:engine.SURFACE_SD=surface_sd
    if offset is not None:engine.SCORE_OFFSET=offset
    if wicket is not None:engine.WICKET_FACTOR=wicket
    rows=[];phase={p:[0,0] for p in ('powerplay','middle','death')};wins=ties=sixes=fours=extras=0
    for j in range(n):
        seed=seed0+j
        # Generate distinct but identically distributed teams to avoid fixed-roster artifacts.
        a=dict(id='a',name='A',players=engine.squad('a',seed*2));b=dict(id='b',name='B',players=engine.squad('b',seed*2+1))
        s=engine.new_match(str(j),a,b,seed)
        for t in s['teams']:t['plan']['bat']=mode
        engine.play(s);i=s['innings'][0];rows.append((i['runs'],i['wickets']))
        wins+=s['winner']==s['innings'][1]['bat'];ties+=s['winner'] is None
        for inn in s['innings']:
            sixes+=sum(b['sixes'] for b in inn['batters'].values());fours+=sum(b['fours'] for b in inn['batters'].values());extras+=inn['extras']
        prev={}
        for e in s['events']:
            if e['type']!='delivery':continue
            p='powerplay' if prev.get(e['innings'],(0,0))[1]<36 else 'middle' if prev.get(e['innings'],(0,0))[1]<90 else 'death'
            runs,balls=prev.get(e['innings'],(0,0));phase[p][0]+=e['runs']-runs;phase[p][1]+=e['ball']-balls;prev[e['innings']]=(e['runs'],e['ball'])
    a=[r[0] for r in rows];w=[r[1] for r in rows]
    return dict(matches=n,first_mean=statistics.mean(a),first_sd=statistics.stdev(a),first_wickets=statistics.mean(w),first_allout=sum(v==10 for v in w)/n,first_200plus=sum(v>=200 for v in a)/n,chase_win=wins/n,ties=ties/n,sixes_per_match=sixes/n,fours_per_match=fours/n,extras_per_match=extras/n,phase={k:6*r/b for k,(r,b) in phase.items()})
if __name__=='__main__':print(json.dumps(simulate(int(sys.argv[1]) if len(sys.argv)>1 else 600),indent=2))
