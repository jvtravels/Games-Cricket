import unittest, sys, tempfile, os, json, copy
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parents[1]))
from engine import *
from economy import run
import server

def make(s=42):
    return new_match('fixture',dict(id='a',name='A',players=squad('a',1)),dict(id='b',name='B',players=squad('b',2)),s)
class EngineTests(unittest.TestCase):
    def test_identical_seed_and_commands(self):
        self.assertEqual(play(make()),play(make()))
    def test_round_robin(self):
        for n in (4,6,8,10):
            rounds=fixtures(list(range(n)));self.assertEqual(len(rounds),n-1)
            all_pairs=[tuple(sorted(x)) for r in rounds for x in r]
            self.assertEqual(len(set(all_pairs)),n*(n-1)//2)
            self.assertTrue(all(len({a for pair in r for a in pair})==n for r in rounds))
    def test_200_matches_invariants(self):
        scores=[];allouts=0
        for k in range(200):
            s=play(make(k));self.assertEqual(s['phase'],'complete')
            self.assertEqual(len(s['innings']),2);self.assertEqual(len({e['seq'] for e in s['events']}),len(s['events']))
            for i in s['innings']:
                self.assertEqual(i['runs'],sum(v['runs'] for v in i['batters'].values())+i['extras'])
                self.assertEqual(i['balls'],sum(v['balls'] for v in i['bowlers'].values()))
                self.assertEqual(i['wickets'],sum(v['out'] for v in i['batters'].values()))
                self.assertLessEqual(i['balls'],120);self.assertLessEqual(i['wickets'],10)
                self.assertTrue(all(v['balls']<=24 for v in i['bowlers'].values()))
                self.assertTrue(all(a['bowler']!=b['bowler'] for a,b in zip(i['overs'],i['overs'][1:])))
            scores.append(s['innings'][0]['runs']);allouts+=s['innings'][0]['wickets']==10
            if s['winner'] is not None:self.assertEqual(s['winner'],max(s['innings'],key=lambda i:i['runs'])['bat'])
        print(f'\n200 full matches: first innings mean {sum(scores)/len(scores):.1f}, all-out {allouts/2:.1f}% (synthetic)')
    def test_invalid_bowler(self):
        s=make();i=current(s);step_over(s);i=current(s)
        if s['phase']=='live' and i['last_bowler']:
            with self.assertRaises(ValueError):step_over(s,{str(i['bowl']):{'bowler':i['last_bowler']}})
    def test_impact_once(self):
        s=make();i=current(s);side=i['bowl'];t=s['teams'][side]
        valid=None
        for incoming in t['bench']:
            for outgoing in t['xi']:
                try:
                    trial=copy.deepcopy(s);impact(trial,side,incoming,outgoing);valid=(incoming,outgoing);break
                except ValueError:pass
            if valid:break
        self.assertIsNotNone(valid);impact(s,side,*valid);self.assertTrue(t['impact_used'])
        with self.assertRaises(ValueError):impact(s,side,*valid)
        play(s)
    def test_training_cap(self):
        p=make_player('p','Opener',2);p['age']=19;p['batting']=65;p['potential']=80
        for w in range(4):
            train(p,'batting',w);train(p,'batting',w)
        self.assertEqual(p['batting'],69)
    def test_standings(self):
        s=play(make());table=standings(['a','b'],[s]);self.assertEqual(sum(x['points'] for x in table),2)
        self.assertEqual(sum(x['played'] for x in table),2)
    def test_economy_ledger(self):
        for supply in (.18,.50,.70):
            v=run(clubs=100,supply=supply,adaptive=True)
            self.assertEqual(v['initial']+v['issued']-v['burn'],v['ending'])
class BackendTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();server.DB=self.temp.name+'/test.db';server.init()
    def tearDown(self):self.temp.cleanup()
    def test_proxy_bid_and_atomic_settlement(self):
        with server.db(True) as c:
            x=server.bid(c,'m1','a1',100);self.assertEqual(x['leader'],'m1')
            y=server.bid(c,'m2','a1',80);self.assertEqual(y['leader'],'m1');self.assertEqual(y['price'],85)
            self.assertEqual(server.reserved(c,'m1')['amount'],100);self.assertEqual(server.reserved(c,'m2')['amount'],0)
            server.settle(c,'a1',True);server.settle(c,'a1',True)
            self.assertEqual(server.one(c,'SELECT owner FROM players WHERE id=?',('global-1',))['owner'],'m1')
            self.assertEqual(server.one(c,'SELECT credits FROM franchises WHERE id=?',('m1',))['credits'],315)
            self.assertEqual(len(server.owned(c,'m1')),19)
    def test_insufficient_credits(self):
        with server.db(True) as c:
            with self.assertRaises(ValueError):server.bid(c,'m1','a1',401)
            server.bid(c,'m1','a1',300)
            with self.assertRaises(ValueError):server.bid(c,'m1','a2',101)
    def test_match_reward_once(self):
        with server.db(True) as c:
            f=server.one(c,"SELECT * FROM fixtures WHERE home='m1' OR away='m1' LIMIT 1")
            server.start_match(c,f['id'],True);server.advance(c,f['id'],fast=True)
            s=json.loads(server.one(c,'SELECT state FROM matches WHERE id=?',(f['id'],))['state'])
            server.finish(c,f['id'],s)
            self.assertEqual(server.one(c,"SELECT COUNT(*) n FROM ledger WHERE reason='Match reward'")['n'],2)
            st=server.state(c);self.assertNotIn('seed',st['match'])
    def test_league_playoff_and_champion(self):
        with server.db(True) as c:
            lid=server.action(c,'/api/create-league',dict(name='Test league',capacity=4,frequency=3,visibility='private',playoffs=True))['id']
            server.action(c,'/api/fill-demo',dict(league=lid))
            for _ in range(7):
                f=server.one(c,"SELECT id FROM fixtures WHERE league=? AND status='scheduled' LIMIT 1",(lid,))
                self.assertIsNotNone(f);server.start_match(c,f['id'],True);server.advance(c,f['id'],fast=True)
            l=server.one(c,'SELECT * FROM leagues WHERE id=?',(lid,));self.assertEqual(l['status'],'completed');self.assertTrue(l['champion'])
            self.assertEqual(server.one(c,"SELECT COUNT(*) n FROM ledger WHERE reason='League reward'")['n'],4)
    def test_cosmetic_no_duplicate(self):
        with server.db(True) as c:
            server.action(c,'/api/buy-cosmetic',{'item':'kit'})
            with self.assertRaises(ValueError):server.action(c,'/api/buy-cosmetic',{'item':'kit'})
            self.assertEqual(server.one(c,"SELECT coins FROM franchises WHERE id='m1'")['coins'],0)
    def test_listing_cannot_exhaust_squad(self):
        with server.db(True) as c:
            # choose nonessential surplus bowlers, 2 listings leave sixteen.
            for i in [13,14]:server.list_auction(c,'m1',f'm1-{i}',70)
            with self.assertRaises(ValueError):server.list_auction(c,'m1','m1-15',70)
if __name__=='__main__':unittest.main()
