"""Paired-seed strategy contrast, not a learned optimum or human playtest."""
import engine,json,statistics
def run(n=200):
    out={}
    for mode in ('safe','balanced','attack','adaptive'):
        wins=ties=0;runs=[];wk=[]
        for j in range(n):
            seed=630000+j;a=dict(id='a',name='A',players=engine.squad('a',seed*2));b=dict(id='b',name='B',players=engine.squad('b',seed*2+1))
            s=engine.new_match('f',a,b,seed);s['teams'][0]['plan']['bat']=mode;s['teams'][1]['plan']['bat']='adaptive'
            engine.play(s);wins+=s['winner']==0;ties+=s['winner'] is None
            own=next(i for i in s['innings'] if i['bat']==0);runs.append(own['runs']);wk.append(own['wickets'])
        out[mode]={'matches':n,'wins':wins,'ties':ties,'win_pct':wins/n,'mean_runs':statistics.mean(runs),'mean_wickets':statistics.mean(wk)}
    return out
if __name__=='__main__':print(json.dumps(run(),indent=2))
