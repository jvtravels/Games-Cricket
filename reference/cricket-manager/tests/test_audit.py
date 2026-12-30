import copy, tempfile, unittest, json, time
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parents[1]))
from engine import *
import server
from economy import run

class AuditTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();server.DB=self.tmp.name+'/audit.db';server.init()
    def tearDown(self):self.tmp.cleanup()
    def test_private_invite_and_privacy(self):
        with server.db(True) as c:
            lid=server.action(c,'/api/create-league',dict(name='Friends',capacity=4,frequency=2,visibility='private'))['id']
            self.assertNotIn(lid,[l['id'] for l in server.state(c,'m2')['leagues']])
            with self.assertRaises(ValueError):server.action(c,'/api/join',{'league':lid},'m2')
            code=server.one(c,'SELECT code FROM invites WHERE league=?',(lid,))['code']
            server.action(c,'/api/join-private',{'code':code},'m2')
            self.assertIn(lid,[l['id'] for l in server.state(c,'m2')['leagues']])
            self.assertFalse(any(l.get('invite_code') for l in server.state(c,'m2')['leagues']))
    def test_stale_command_and_seed(self):
        with server.db(True) as c:
            f=server.one(c,"SELECT * FROM fixtures WHERE home='m1' OR away='m1' LIMIT 1")
            server.start_match(c,f['id'],True);s=server.state(c)['match']
            self.assertNotIn('seed',s)
            with self.assertRaises(ValueError):server.action(c,'/api/command',{'match':f['id'],'expected_sequence':-1,'command':{'intent':'balanced'}})
            server.action(c,'/api/command',{'match':f['id'],'expected_sequence':s['sequence'],'command':{'intent':'balanced'}})
            self.assertEqual(server.state(c)['match']['queued_command']['intent'],'balanced')
            server.advance(c,f['id'])
            with self.assertRaises(ValueError):server.action(c,'/api/command',{'match':f['id'],'expected_sequence':s['sequence'],'command':{}})
    def test_atomic_invalid_tactic(self):
        s=new_match('a',dict(id='a',name='A',players=squad('a',1)),dict(id='b',name='B',players=squad('b',2)),7)
        before=copy.deepcopy(s)
        with self.assertRaises(ValueError):step_over(s,{str(current(s)['bat']):{'intent':'invalid'}})
        self.assertEqual(before,s)
    def test_aging_retirement_grant_once(self):
        with server.db(True) as c:
            d=10000;server.lifecycle(c,d);server.activity(c,'m1',d);p=server.owned(c,'m1')[0];p['age']=39;p['retire_age']=40
            c.execute('UPDATE players SET data=? WHERE id=?',(server.enc(p),p['id']))
            server.lifecycle(c,d+364);server.activity(c,'m1',d+364);server.activity(c,'m1',d+364);server.lifecycle(c,d+364)
            self.assertIsNotNone(server.one(c,'SELECT id FROM retired_players WHERE id=?',(p['id'],)))
            self.assertEqual(server.one(c,"SELECT credits FROM franchises WHERE id='m1'")['credits'],475)
            self.assertTrue(valid_xi(*[server.team(c,'m1')[k] for k in ('players','xi','bench')]))
    def test_release_and_equipment(self):
        with server.db(True) as c:
            server.action(c,'/api/release',{'player':'m1-13'});self.assertEqual(len(server.owned(c,'m1')),17)
            with self.assertRaises(ValueError):server.action(c,'/api/equip',{'item':'kit'})
            server.action(c,'/api/buy-cosmetic',{'item':'kit'});server.action(c,'/api/equip',{'item':'kit'})
            self.assertEqual(server.state(c)['equipment']['Jersey'],'kit')
    def test_economy_two_ledgers_and_churn(self):
        v=run(clubs=100,seed=88,churn=.08,adaptive=True,supply=.7)
        self.assertEqual(v['coin_initial']+v['coin_issued']-v['coin_burn'],v['coin_ending'])
        self.assertTrue(v['ledger_balanced'])
    def test_10_team_schedule_and_leave(self):
        with server.db(True) as c:
            lid=server.action(c,'/api/create-league',dict(name='Ten clubs',capacity=10,frequency=3,visibility='public'))['id']
            server.action(c,'/api/fill-demo',{'league':lid})
            self.assertEqual(server.one(c,'SELECT COUNT(*) n FROM fixtures WHERE league=?',(lid,))['n'],45)
            lid2=server.action(c,'/api/create-league',dict(name='Leave test',capacity=4,frequency=3,visibility='public'),'m9')['id']
            server.action(c,'/api/leave-recruiting',{'league':lid2},'m9')
            self.assertEqual(server.one(c,'SELECT status FROM leagues WHERE id=?',(lid2,))['status'],'cancelled')
    def test_bid_history_and_private_max(self):
        with server.db(True) as c:
            server.bid(c,'m1','a1',100)
            self.assertEqual(server.state(c,'m1')['market'][0]['my_maximum'],100)
            self.assertIsNone(server.state(c,'m2')['market'][0]['my_maximum'])
            server.settle(c,'a1',True)
            self.assertEqual(server.state(c,'m1')['transfers'][0]['status'],'sold')
