"""Generate anonymous aggregate calibration inputs from Cricsheet IPL JSON.
Usage: python cricket_data.py /path/ipl_json.zip > cricket-baseline.json
Source: https://cricsheet.org/downloads/ipl_json.zip ; ODC Attribution 1.0.
No player names or scoresheets are distributed in aggregate output.
"""
import json,sys,zipfile,statistics,hashlib
from collections import Counter
PHASES=('powerplay','middle','death')
def phase(overs):return PHASES[0 if overs<6 else 1 if overs<15 else 2]
def collect(path):
    groups={}
    with zipfile.ZipFile(path) as z:
        for name in z.namelist():
            if not name.endswith('.json'):continue
            d=json.loads(z.read(name));info=d['info'];year=str(info.get('season'))
            if year not in ('2023','2024','2025','2026'):continue
            g=groups.setdefault(year,{'seen':0,'eligible':0,'innings':[],'phases':{p:Counter() for p in PHASES},'chase_wins':0,'ties':0})
            g['seen']+=1
            innings=d.get('innings',[])
            if info.get('overs')!=20 or info['outcome'].get('method') or len(innings)<2 or info['outcome'].get('result') in ('no result','abandoned'):continue
            regular=[i for i in innings if not i.get('super_over')]
            if len(regular)!=2 or any(i.get('target',{}).get('overs',20)!=20 for i in regular):continue
            counters=[]
            for inn in regular:
                agg=Counter()
                for over in inn['overs']:
                    p=phase(over['over']);a=Counter()
                    for de in over['deliveries']:
                        ex=de.get('extras',{});ru=de['runs'];wk=sum(w['kind']!='retired hurt' for w in de.get('wickets',[]))
                        a['deliveries']+=1;a['runs']+=ru['total'];a['wickets']+=wk;a['extras']+=ru['extras']
                        if 'wides' in ex:a['wide']+=1;a['wide_runs']+=ex['wides']
                        elif 'noballs' in ex:a['no_ball']+=1;a['no_ball_runs']+=ru['total'];a['no_ball_bat_runs']+=ru['batter']
                        else:
                            a['legal']+=1
                            if wk:a['W']+=1
                            elif ex.get('byes') or ex.get('legbyes'):
                                a['bye']+=bool(ex.get('byes'));a['legbye']+=bool(ex.get('legbyes'));a['bye_runs']+=ru['extras']
                            else:a[str(min(6,ru['batter']))]+=1
                            if ru['batter']==4 and not ru.get('non_boundary'):a['fours']+=1
                            if ru['batter']==6 and not ru.get('non_boundary'):a['sixes']+=1
                        for w in de.get('wickets',[]):a['dismissal:'+w['kind']]+=1
                    agg.update(a);g['phases'][p].update(a)
                counters.append(agg)
            # All included matches must have an ordinary completed first innings.
            if counters[0]['legal']<120 and counters[0]['wickets']<10:
                # Undo aggregation for rare malformed/incomplete record by excluding entire match on next pass.
                raise ValueError(f'Unexpected incomplete first innings {name}')
            g['eligible']+=1;g['innings'].append([dict(counters[0]),dict(counters[1])])
            g['chase_wins']+=counters[1]['runs']>counters[0]['runs'];g['ties']+=counters[1]['runs']==counters[0]['runs']
    return groups
def summarize(g):
    n=g['eligible'];first=[x[0] for x in g['innings']];both=[y for x in g['innings'] for y in x]
    return {'matches_seen':g['seen'],'matches':n,'first_mean':statistics.mean(x['runs'] for x in first),'first_sd':statistics.stdev(x['runs'] for x in first),'first_wickets':statistics.mean(x['wickets'] for x in first),'first_allout':sum(x['wickets']>=10 for x in first)/n,'first_200plus':sum(x['runs']>=200 for x in first)/n,'chase_win':g['chase_wins']/n,'ties':g['ties']/n,'sixes_per_match':sum(x.get('sixes',0) for x in both)/n,'fours_per_match':sum(x.get('fours',0) for x in both)/n,'extras_per_match':sum(x.get('extras',0) for x in both)/n,'phase':{p:{**dict(c),'rr':6*c['runs']/c['legal']} for p,c in g['phases'].items()}}
def main(path):
    groups=collect(path);train={'seen':0,'eligible':0,'innings':[],'phases':{p:Counter() for p in PHASES},'chase_wins':0,'ties':0}
    for year in ('2023','2024'):
        g=groups[year]
        for k in ('seen','eligible','chase_wins','ties'):train[k]+=g[k]
        train['innings']+=g['innings']
        for p,c in g['phases'].items():train['phases'][p].update(c)
    return {'source':'Cricsheet IPL JSON, https://cricsheet.org/downloads/ipl_json.zip','license':'ODC-BY 1.0, https://cricsheet.org/license/','archive_sha256':hashlib.sha256(open(path,'rb').read()).hexdigest(),'train_years':['2023','2024'],'holdout_years':['2025','2026'],'training':summarize(train),'seasons':{y:summarize(g) for y,g in groups.items()}}
if __name__=='__main__':print(json.dumps(main(sys.argv[1]),indent=2))
