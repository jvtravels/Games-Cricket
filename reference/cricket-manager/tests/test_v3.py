import os,sys,tempfile,unittest,copy,json,sqlite3,concurrent.futures,threading,urllib.request,urllib.error
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parents[1]))
import server,engine,recovery
from economy_policy import credit_grant,lot_budget
from role_economy import run
class V3Tests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();server.DB=self.tmp.name+'/v3.db';server.init()
    def tearDown(self):self.tmp.cleanup()
    def test_credential_and_session_isolation(self):
        with server.db(True) as c:
            server.provision(c,'m1','example-test-only-123')
            with self.assertRaises(PermissionError):server.authenticate(c,'m2','example-test-only-123')
            token=server.authenticate(c,'m1','example-test-only-123')
            self.assertEqual(server.session_identity(c,token),'m1')
            with self.assertRaises(PermissionError):server.session_identity(c,token+'changed')
            server.provision(c,'m1','different-test-only-123')
            with self.assertRaises(PermissionError):server.session_identity(c,token)
    def test_secure_http_disables_impersonation_and_demo(self):
        from http.server import ThreadingHTTPServer
        with server.db(True) as c:server.provision(c,'m1','example-test-only-123')
        prev=server.AUTH_REQUIRED;server.AUTH_REQUIRED=True
        http=ThreadingHTTPServer(('127.0.0.1',0),server.Handler);threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            base='http://127.0.0.1:'+str(http.server_port)
            def request(path,data=None,token=None):
                headers={'Content-Type':'application/json','X-Demo-Manager':'m2'}
                if token:headers['Authorization']='Bearer '+token
                try:
                    with urllib.request.urlopen(urllib.request.Request(base+path,data=json.dumps(data).encode() if data is not None else None,headers=headers)) as r:return r.status,json.loads(r.read())
                except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
            self.assertEqual(request('/api/state')[0],401)
            code,data=request('/api/login',{'manager':'m1','password':'example-test-only-123'})
            self.assertEqual(code,200)
            token=data['token'];self.assertEqual(request('/api/state',token=token)[1]['manager'],'m1')
            self.assertEqual(request('/api/settle-demo',{'auction':'a1','request_id':'x'},token)[0],401)
            self.assertEqual(request('/api/economy',token=token)[0],401)
        finally:http.shutdown();http.server_close();server.AUTH_REQUIRED=prev
    def test_match_replay_and_restore(self):
        with server.db(True) as c:
            f=server.one(c,"SELECT id FROM fixtures WHERE home='m1' OR away='m1' LIMIT 1")['id']
            server.start_match(c,f,True);server.advance(c,f);server.advance(c,f,fast=True)
            self.assertTrue(server.verify_replay(c,f))
            self.assertTrue(recovery.audit(c))
        dst=self.tmp.name+'/restore.db';self.assertTrue(recovery.backup(server.DB,dst))
        with sqlite3.connect(dst) as c:self.assertTrue(recovery.audit(c))
        original=server.DB;server.DB=dst
        try:
            with server.db() as c:self.assertTrue(server.verify_replay(c,f))
        finally:server.DB=original
    def test_1000_contending_operations(self):
        def op(j):
            try:
                with server.db(True) as c:
                    if j>=950:server.settle(c,'a1',True)
                    else:server.bid(c,f'm{j%10+1}','a1',40+j%360)
                return True
            except ValueError:return False
        with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
            result=list(pool.map(op,range(1000)))
        self.assertTrue(any(result))
        with server.db() as c:
            self.assertEqual(server.one(c,"SELECT status FROM auctions WHERE id='a1'")['status'],'sold')
            self.assertEqual(server.one(c,"SELECT COUNT(*) n FROM ledger WHERE id='a1:buy'")['n'],1)
            self.assertTrue(recovery.audit(c))
    def test_activity_and_policy_bounds(self):
        self.assertEqual(credit_grant(695),5);self.assertEqual(credit_grant(800),0)
        self.assertEqual(lot_budget(0,100),0);self.assertEqual(lot_budget(100,0),0)
        with server.db(True) as c:
            server.activity(c,'m1',10000);server.activity(c,'m1',10056);server.activity(c,'m1',10056)
            self.assertEqual(server.one(c,"SELECT credits FROM franchises WHERE id='m1'")['credits'],475)
            self.assertEqual(server.one(c,"SELECT credits FROM franchises WHERE id='m2'")['credits'],400)
    def test_role_economy(self):
        d=run(22,clubs=100,cycles=5,churn=.08)
        self.assertTrue(d['invariants_passed'])
    def test_attacking_tactics_have_risk(self):
        a=dict(id='a',name='a',players=engine.squad('a',123));b=dict(id='b',name='b',players=engine.squad('b',456));s=engine.new_match('f',a,b,123)
        i=engine.current(s);bat=engine.player(s,i['bat'],i['striker']);bow=engine.player(s,i['bowl'],engine.choose_bowler(s))
        safe=engine.outcome_weights(s,bat,bow,'safe','balanced');attack=engine.outcome_weights(s,bat,bow,'attack','balanced')
        self.assertGreater(attack[4]+attack[5],safe[4]+safe[5]);self.assertGreater(attack[6],safe[6])
    def test_worker_isolation(self):
        def bad(c):
            c.execute("UPDATE franchises SET coins=0 WHERE id='m1'");raise ValueError('injected')
        server.run_job('test','bad',bad)
        with server.db() as c:
            self.assertEqual(server.one(c,"SELECT coins FROM franchises WHERE id='m1'")['coins'],250)
            self.assertEqual(server.one(c,"SELECT attempts FROM job_errors WHERE ref='bad'")['attempts'],1)
        server.run_job('test','good',lambda c: server.tx(c,'m2','coins',1,'test','test:good'))
        with server.db() as c:self.assertEqual(server.one(c,"SELECT coins FROM franchises WHERE id='m2'")['coins'],251)
