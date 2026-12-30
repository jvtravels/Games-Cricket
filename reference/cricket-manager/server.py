"""Local prototype backend. SQLite only; demo identity, NOT public-production authentication."""
import hashlib, hmac, getpass, sys, json, sqlite3, time, threading, os, uuid, mimetypes, secrets
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlparse
from contextlib import contextmanager
from engine import *
from economy import run as economy_run
from economy_policy import credit_grant,lot_budget,cosmetics_for_quarter
ROOT=Path(__file__).parent
DB=os.environ.get('CRICKET_DB',str(ROOT/'demo.db'))
ME='m1'
AUTH_REQUIRED=os.environ.get('CRICKET_AUTH_MODE')=='required'
DEMO_ENDPOINTS={'/api/start-demo','/api/advance','/api/finish-demo','/api/fill-demo','/api/settle-demo'}
LOGIN_LOCK=threading.Lock();LOGIN_ATTEMPTS={}
def uid():return uuid.uuid4().hex[:16]
def now():return int(time.time())
def enc(v):return json.dumps(v,separators=(',',':'))
@contextmanager
def db(write=False):
    c=sqlite3.connect(DB,timeout=15);c.row_factory=sqlite3.Row;c.execute('PRAGMA foreign_keys=ON')
    try:
        c.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
        yield c
        c.commit()
    except:c.rollback();raise
    finally:c.close()
def one(c,sql,args=()):
    r=c.execute(sql,args).fetchone();return dict(r) if r else None
def rows(c,sql,args=()):return [dict(r) for r in c.execute(sql,args)]
def init():
    with db(True) as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS franchises(id TEXT PRIMARY KEY,name TEXT NOT NULL,credits INTEGER NOT NULL CHECK(credits>=0),coins INTEGER NOT NULL CHECK(coins>=0),plan TEXT NOT NULL,xi TEXT,bench TEXT);
        CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY,owner TEXT REFERENCES franchises(id),data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS auctions(id TEXT PRIMARY KEY,player TEXT NOT NULL REFERENCES players(id),seller TEXT REFERENCES franchises(id),reserve INTEGER NOT NULL,ends INTEGER NOT NULL,status TEXT NOT NULL,leader TEXT REFERENCES franchises(id),price INTEGER NOT NULL,original_end INTEGER NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS one_live_listing ON auctions(player) WHERE status IN ('open','pending');
        CREATE TABLE IF NOT EXISTS bids(auction TEXT NOT NULL REFERENCES auctions(id),bidder TEXT NOT NULL REFERENCES franchises(id),max_bid INTEGER NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(auction,bidder));
        CREATE TABLE IF NOT EXISTS ledger(id TEXT PRIMARY KEY,franchise TEXT NOT NULL REFERENCES franchises(id),currency TEXT NOT NULL,amount INTEGER NOT NULL,reason TEXT NOT NULL,time INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS leagues(id TEXT PRIMARY KEY,name TEXT NOT NULL,commissioner TEXT NOT NULL,capacity INTEGER NOT NULL,visibility TEXT NOT NULL,frequency INTEGER NOT NULL,playoffs INTEGER NOT NULL,status TEXT NOT NULL,champion TEXT);
        CREATE TABLE IF NOT EXISTS members(league TEXT REFERENCES leagues(id),franchise TEXT REFERENCES franchises(id),PRIMARY KEY(league,franchise));
        CREATE TABLE IF NOT EXISTS fixtures(id TEXT PRIMARY KEY,league TEXT REFERENCES leagues(id),round INTEGER NOT NULL,home TEXT REFERENCES franchises(id),away TEXT REFERENCES franchises(id),scheduled INTEGER NOT NULL,status TEXT NOT NULL,playoff INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY REFERENCES fixtures(id),state TEXT NOT NULL,next_tick INTEGER NOT NULL,commands TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS cosmetics(id TEXT PRIMARY KEY,name TEXT NOT NULL,price INTEGER NOT NULL,category TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS inventory(franchise TEXT REFERENCES franchises(id),item TEXT REFERENCES cosmetics(id),PRIMARY KEY(franchise,item));
        CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,result TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS invites(league TEXT PRIMARY KEY REFERENCES leagues(id),code TEXT UNIQUE NOT NULL);
        CREATE TABLE IF NOT EXISTS lifecycle(key TEXT PRIMARY KEY,value INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS retired_players(id TEXT PRIMARY KEY,data TEXT NOT NULL,retired_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS activity(franchise TEXT PRIMARY KEY REFERENCES franchises(id),last_day INTEGER NOT NULL,grant_cycle INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS credentials(franchise TEXT PRIMARY KEY REFERENCES franchises(id),salt TEXT NOT NULL,digest TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,franchise TEXT NOT NULL REFERENCES franchises(id),expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS market_cycles(cycle INTEGER PRIMARY KEY,quota INTEGER NOT NULL,issued INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS match_origins(match TEXT PRIMARY KEY,state TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS match_steps(match TEXT NOT NULL,seq INTEGER NOT NULL,commands TEXT NOT NULL,checksum TEXT NOT NULL,PRIMARY KEY(match,seq));
        CREATE TABLE IF NOT EXISTS trade_flags(auction TEXT PRIMARY KEY,reason TEXT NOT NULL,created INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS job_errors(kind TEXT NOT NULL,ref TEXT NOT NULL,attempts INTEGER NOT NULL,next_retry INTEGER NOT NULL,PRIMARY KEY(kind,ref));
        CREATE TABLE IF NOT EXISTS replay_attempts(id TEXT PRIMARY KEY,fixture TEXT NOT NULL,state TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS equipment(franchise TEXT REFERENCES franchises(id),category TEXT,item TEXT REFERENCES cosmetics(id),PRIMARY KEY(franchise,category));
        ''')
        if one(c,'SELECT id FROM franchises LIMIT 1'):return
        names=['Mumbai Falcons','Delhi Titans','Pune Warriors','Chennai Lions','Kolkata Knights','Bengaluru Eagles','Ahmedabad Kings','Jaipur Royals','Lucknow Strikers','Hyderabad Hawks']
        for i,name in enumerate(names,1):
            fid=f'm{i}';c.execute('INSERT INTO franchises VALUES(?,?,?,?,?,?,?)',(fid,name,400,250,enc({'bat':'adaptive','bowl':'adaptive','impact':'manual'}),None,None))
            for p in squad(fid,123+i):c.execute('INSERT INTO players VALUES(?,?,?)',(p['id'],fid,enc(p)))
            for currency,amount in [('credits',400),('coins',250)]:c.execute('INSERT INTO ledger VALUES(?,?,?,?,?,?)',(f'init:{fid}:{currency}',fid,currency,amount,'Welcome allocation',now()))
        for i,role in enumerate(['Spinner','Fast bowler','Finisher','Wicketkeeper','All-rounder','Opener']):
            p=make_player(f'global-{i+1}',role,1024);c.execute('INSERT INTO players VALUES(?,?,?)',(p['id'],None,enc(p)));end=now()+7200+i*300
            c.execute('INSERT INTO auctions VALUES(?,?,?,?,?,?,?,?,?)',(f'a{i+1}',p['id'],None,40+i*5,end,'open',None,40+i*5,end))
        c.execute('INSERT INTO leagues VALUES(?,?,?,?,?,?,?,?,?)',('l1','Mumbai Champions League',ME,8,'public',3,1,'recruiting',None))
        for i in range(1,9):c.execute('INSERT INTO members VALUES(?,?)',('l1',f'm{i}'))
        start_league(c,'l1',demo=True)
        c.execute('INSERT INTO leagues VALUES(?,?,?,?,?,?,?,?,?)',('l2','Sunday Community League','m2',4,'public',2,1,'recruiting',None))
        for p in ('m2','m3','m4'):c.execute('INSERT INTO members VALUES(?,?)',('l2',p))
        for id,name,price,cat in [('kit','Midnight jersey',250,'Jersey'),('crest','Gold falcon crest',200,'Crest'),('frame','Champion frame',400,'Profile'),('score','Night scoreboard',500,'Match theme'),('stadium','Floodlit stadium',800,'Stadium')]:
            c.execute('INSERT INTO cosmetics VALUES(?,?,?,?)',(id,name,price,cat))
def provision(c,fid,password):
    if not one(c,'SELECT id FROM franchises WHERE id=?',(fid,)):raise ValueError('Unknown manager')
    if len(password)<12 or len(password)>128:raise ValueError('Password must be 12–128 characters')
    salt=secrets.token_hex(16);digest=hashlib.scrypt(password.encode(),salt=bytes.fromhex(salt),n=2**14,r=8,p=1).hex()
    c.execute('INSERT OR REPLACE INTO credentials VALUES(?,?,?)',(fid,salt,digest));c.execute('DELETE FROM sessions WHERE franchise=?',(fid,))
def authenticate(c,fid,password):
    row=one(c,'SELECT * FROM credentials WHERE franchise=?',(fid,))
    salt=bytes.fromhex(row['salt']) if row else b'\0'*16
    digest=hashlib.scrypt(password.encode(),salt=salt,n=2**14,r=8,p=1).hex()
    if not row or not hmac.compare_digest(digest,row['digest']):raise PermissionError('Invalid login')
    token=secrets.token_urlsafe(32);c.execute('DELETE FROM sessions WHERE expires<=?',(now(),))
    c.execute('INSERT INTO sessions VALUES(?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),fid,now()+86400));return token
def session_identity(c,token):
    row=one(c,'SELECT franchise FROM sessions WHERE token_hash=? AND expires>?',(hashlib.sha256(token.encode()).hexdigest(),now()))
    if not row:raise PermissionError('Sign in required')
    return row['franchise']
def activity(c,fid,day=None):
    day=now()//86400 if day is None else day;cy=day//28
    a=one(c,'SELECT * FROM activity WHERE franchise=?',(fid,))
    if not a:
        c.execute('INSERT INTO activity VALUES(?,?,?)',(fid,day,cy));return
    if cy>a['grant_cycle']:
        f=one(c,'SELECT credits FROM franchises WHERE id=?',(fid,));grant=credit_grant(f['credits'])
        if grant:tx(c,fid,'credits',grant,'Periodic credit allocation',f'credit:{fid}:{cy}')
    c.execute('UPDATE activity SET last_day=?,grant_cycle=? WHERE franchise=?',(day,cy,fid))
def feeder(c,day):
    cy=day//28;active=rows(c,'SELECT franchise FROM activity WHERE last_day>=?',(day-28,))
    slots=sum(max(0,22-len(owned(c,x['franchise']))-reserved(c,x['franchise'])['slots']) for x in active)
    prev=one(c,'SELECT COALESCE(SUM(amount),0) n FROM ledger WHERE currency=? AND time>=? AND time<?',('credits',(cy-1)*28*86400,cy*28*86400))['n']
    quota=lot_budget(len(active),slots,prev)
    row=one(c,'SELECT * FROM market_cycles WHERE cycle=?',(cy,))
    if not row:c.execute('INSERT INTO market_cycles VALUES(?,?,0)',(cy,quota));issued=0
    else:issued=row['issued']
    # Cumulative weekly release; never flood supply in the first week.
    limit=min(quota,max(1,round(quota*((day%28)//7+1)/4))) if quota else 0
    if issued>=limit:return
    existing=one(c,"SELECT COUNT(*) n FROM auctions WHERE seller IS NULL AND status IN ('open','pending')")['n']
    count=max(0,min(limit-issued,slots-existing,8))
    roles=('Opener','Wicketkeeper','All-rounder','Fast bowler','Spinner','Finisher')
    for j in range(count):
        p=make_player(uid(),roles[(issued+j)%len(roles)],day);p['age_due']=day+364;p['last_age_cycle']=day//364
        c.execute('INSERT INTO players VALUES(?,?,?)',(p['id'],None,enc(p)))
        end=now()+86400;c.execute('INSERT INTO auctions VALUES(?,?,?,?,?,?,?,?,?)',(uid(),p['id'],None,40,end,'open',None,40,end))
    c.execute('UPDATE market_cycles SET quota=?,issued=issued+? WHERE cycle=?',(quota,count,cy))
def update_catalog(c,day):
    row=one(c,"SELECT value FROM lifecycle WHERE key='catalog_epoch'")
    if not row:
        c.execute("INSERT INTO lifecycle VALUES('catalog_epoch',?)",(day,));epoch=day
    else:epoch=row['value']
    for q in range(max(0,(day-epoch)//84)+1):
        for item in cosmetics_for_quarter(q):
            c.execute('INSERT OR IGNORE INTO cosmetics VALUES(?,?,?,?)',item)
def lifecycle(c,day=None):
    # Explicit calendar days rather than per-league aging. Every action is inside caller transaction.
    day=now()//86400 if day is None else day
    update_catalog(c,day)
    row=one(c,"SELECT value FROM lifecycle WHERE key='last_day'")
    if not row:
        c.execute("INSERT INTO lifecycle VALUES('last_day',?)",(day,))
        for row in rows(c,'SELECT id,data FROM players'):
            p=json.loads(row['data']);p.setdefault('last_age_cycle',day//364);p.setdefault('age_due',day+364)
            c.execute('UPDATE players SET data=? WHERE id=?',(enc(p),row['id']))
        return
    if day<row['value']:return
    for row in rows(c,'SELECT id,owner,data FROM players'):
        p=json.loads(row['data']);
        if p.get('retired') or p.get('released'):continue
        due=p.get('age_due',day+364)
        if day<due:continue
        if player_locked(c,row['id']) or one(c,"SELECT id FROM auctions WHERE player=? AND status IN ('open','pending')",(row['id'],)):continue
        for _ in range(1+(day-due)//364):
            age_player(p,p.get('last_age_cycle',0)+1)
        p['age_due']=due+(1+(day-due)//364)*364
        if p['age']>=p['retire_age']:
            c.execute('INSERT INTO retired_players VALUES(?,?,?)',(row['id'],enc(p),day))
            # Historical auctions reference player row. Preserve historical ID; remove ownership.
            c.execute('UPDATE players SET owner=NULL,data=? WHERE id=?',(enc({**p,'retired':True}),row['id']))
            if row['owner']:
                remaining=owned(c,row['owner']);xi,bench=default_lineup(remaining)
                if not valid_xi(remaining,xi,bench):
                    repl=make_player(uid(),p['role'],day);repl['age']=19;repl['last_age_cycle']=day//364;repl['age_due']=day+364
                    repl['nontradable']=True
                    c.execute('INSERT INTO players VALUES(?,?,?)',(repl['id'],row['owner'],enc(repl)))
        else:c.execute('UPDATE players SET data=? WHERE id=?',(enc(p),row['id']))
    feeder(c,day)
    c.execute("UPDATE lifecycle SET value=? WHERE key='last_day'",(day,))
def owned(c,fid):return [json.loads(x['data']) for x in rows(c,'SELECT data FROM players WHERE owner=?',(fid,))]
def team(c,fid):
    f=one(c,'SELECT * FROM franchises WHERE id=?',(fid,))
    if not f:raise ValueError('Unknown franchise')
    players=owned(c,fid);xi=json.loads(f['xi']) if f['xi'] else None;bench=json.loads(f['bench']) if f['bench'] else None
    if not xi or not valid_xi(players,xi,bench or []):xi,bench=default_lineup(players)
    return dict(id=fid,name=f['name'],players=players,xi=xi,bench=bench,plan=json.loads(f['plan']))
def tx(c,fid,currency,amount,reason,key):
    if currency not in ('coins','credits'):raise ValueError('Invalid currency')
    if one(c,'SELECT id FROM ledger WHERE id=?',(key,)):return
    changed=c.execute(f'UPDATE franchises SET {currency}={currency}+? WHERE id=? AND {currency}+?>=0',(amount,fid,amount)).rowcount
    if not changed:raise ValueError('Insufficient balance')
    c.execute('INSERT INTO ledger VALUES(?,?,?,?,?,?)',(key,fid,currency,amount,reason,now()))
def reserved(c,fid,exclude=None):
    return one(c,"SELECT COALESCE(SUM(b.max_bid),0) amount,COUNT(*) slots FROM bids b JOIN auctions a ON a.id=b.auction WHERE b.bidder=? AND a.leader=b.bidder AND a.status IN ('open','pending') AND (? IS NULL OR a.id!=?)",(fid,exclude,exclude))
def list_auction(c,fid,pid,reserve):
    p=one(c,'SELECT * FROM players WHERE id=? AND owner=?',(pid,fid))
    if not p:raise ValueError('Player is not owned')
    if json.loads(p['data']).get('nontradable'):raise ValueError('Academy safety player is not tradable')
    listings={r['player'] for r in rows(c,"SELECT player FROM auctions WHERE seller=? AND status IN ('open','pending')",(fid,))}
    remaining=[p for p in owned(c,fid) if p['id'] not in listings|{pid}];xi,bench=default_lineup(remaining)
    if len(remaining)<16 or not valid_xi(remaining,xi,bench):raise ValueError('Sale would leave an invalid squad')
    if reserve<10 or reserve>1000:raise ValueError('Reserve must be 10–1000')
    if pid in listings:raise ValueError('Player already listed')
    # Starter resale lock: first 4 weeks, for locally seeded demo players relaxed only after explicit owner action.
    a=uid();end=now()+7200;c.execute('INSERT INTO auctions VALUES(?,?,?,?,?,?,?,?,?)',(a,pid,fid,reserve,end,'open',None,reserve,end));return a
def bid(c,fid,aid,maximum):
    a=one(c,'SELECT * FROM auctions WHERE id=?',(aid,))
    if not a or a['status']!='open' or a['ends']<=now():raise ValueError('Auction has closed')
    if type(maximum) is not int or maximum<1 or maximum>10000:raise ValueError('Invalid maximum bid')
    if a['seller']==fid:raise ValueError('Cannot bid on your own player')
    old=one(c,'SELECT * FROM bids WHERE auction=? AND bidder=?',(aid,fid))
    minimum=a['reserve'] if not a['leader'] else a['price']+5
    if old and maximum<=old['max_bid']:raise ValueError('Raise your previous maximum')
    if maximum<minimum and a['leader']!=fid:raise ValueError(f'Minimum bid is {minimum}')
    r=reserved(c,fid,aid);f=one(c,'SELECT credits FROM franchises WHERE id=?',(fid,))
    if f['credits']-r['amount']<maximum:raise ValueError('Not enough unreserved credits')
    if len(owned(c,fid))+r['slots']>=22:raise ValueError('No unreserved squad slot')
    c.execute('INSERT INTO bids VALUES(?,?,?,?) ON CONFLICT(auction,bidder) DO UPDATE SET max_bid=excluded.max_bid,created=excluded.created',(aid,fid,maximum,time.time_ns()))
    bids=rows(c,'SELECT * FROM bids WHERE auction=? ORDER BY max_bid DESC,created ASC',(aid,))
    leader=bids[0]['bidder'];p=min(bids[0]['max_bid'],max(a['reserve'],bids[1]['max_bid']+5 if len(bids)>1 else a['reserve']))
    end=a['ends']
    if end-now()<=30:end=min(a['original_end']+120,max(end,now()+30))
    c.execute('UPDATE auctions SET leader=?,price=?,ends=? WHERE id=?',(leader,p,end,aid))
    return {'leader':leader,'price':p,'ends':end}
def player_locked(c,pid):
    for row in rows(c,"SELECT state FROM matches m JOIN fixtures f ON f.id=m.id WHERE f.status='live'"):
        s=json.loads(row['state'])
        if any(pid in t['xi'] or pid in t['bench'] for t in s['teams']):return True
    return False
def settle(c,aid,force=False):
    a=one(c,'SELECT * FROM auctions WHERE id=?',(aid,))
    if not a or a['status'] not in ('open','pending'):return
    if not force and a['ends']>now():return
    if not a['leader']:c.execute("UPDATE auctions SET status='expired' WHERE id=?",(aid,));return
    if player_locked(c,a['player']):
        c.execute("UPDATE auctions SET status=? WHERE id=?",('cancelled' if now()>a['ends']+2700 else 'pending',aid));return
    p=one(c,'SELECT owner FROM players WHERE id=?',(a['player'],))
    if p['owner']!=a['seller'] or len(owned(c,a['leader']))>=22:
        c.execute("UPDATE auctions SET status='cancelled' WHERE id=?",(aid,));return
    if a['seller']:
        remaining=[x for x in owned(c,a['seller']) if x['id']!=a['player']]
        xi,bench=default_lineup(remaining)
        if not valid_xi(remaining,xi,bench):
            c.execute("UPDATE auctions SET status='cancelled' WHERE id=?",(aid,));return
    fee=round(a['price']*.05) if a['seller'] else 0
    if a['seller']:
        recent=one(c,"SELECT COUNT(*) n FROM auctions WHERE status='sold' AND seller IS NOT NULL AND ((seller=? AND leader=?) OR (seller=? AND leader=?)) AND ends>=?",(a['seller'],a['leader'],a['leader'],a['seller'],now()-28*86400))['n']
        if recent>=3:c.execute('INSERT OR IGNORE INTO trade_flags VALUES(?,?,?)',(aid,'Repeated peer transfer pair',now()))
    tx(c,a['leader'],'credits',-a['price'],'Player purchase',f'{aid}:buy')
    if a['seller']:tx(c,a['seller'],'credits',a['price']-fee,'Player sale',f'{aid}:sell')
    c.execute('UPDATE players SET owner=? WHERE id=?',(a['leader'],a['player']))
    c.execute("UPDATE auctions SET status='sold' WHERE id=?",(aid,))
def schedule_time(c,t,h,a):
    while one(c,"SELECT id FROM fixtures WHERE status IN ('scheduled','live') AND ABS(scheduled-?)<1800 AND (home IN (?,?) OR away IN (?,?))",(t,h,a,h,a)):t+=1800
    return t
def start_league(c,lid,demo=False):
    l=one(c,'SELECT * FROM leagues WHERE id=?',(lid,));ids=[r['franchise'] for r in rows(c,'SELECT franchise FROM members WHERE league=? ORDER BY franchise',(lid,))]
    if not l or l['status']!='recruiting' or len(ids)!=l['capacity']:raise ValueError('League must be full')
    start=now()+600; spacing=round(7*86400/l['frequency'])
    for r,pairs in enumerate(fixtures(ids)):
        for i,(h,a) in enumerate(pairs):
            t=start+r*spacing+i*60
            # Stagger conflicts across league calendars.
            while one(c,"SELECT id FROM fixtures WHERE status IN ('scheduled','live') AND ABS(scheduled-?)<1800 AND (home IN (?,?) OR away IN (?,?))",(t,h,a,h,a)):t+=1800
            c.execute('INSERT INTO fixtures VALUES(?,?,?,?,?,?,?,?)',(uid(),lid,r+1,h,a,t,'scheduled',0))
    c.execute("UPDATE leagues SET status='active' WHERE id=?",(lid,))
def start_match(c,fid,force=False):
    f=one(c,'SELECT * FROM fixtures WHERE id=?',(fid,))
    if not f or f['status']!='scheduled':raise ValueError('Fixture unavailable')
    if not force and f['scheduled']>now():raise ValueError('Fixture has not reached scheduled time')
    if one(c,"SELECT id FROM fixtures WHERE status='live' AND (home IN (?,?) OR away IN (?,?))",(f['home'],f['away'],f['home'],f['away'])):raise ValueError('Squad is already in a match')
    home=team(c,f['home']);away=team(c,f['away'])
    for t in (home,away):
        pending={x['player'] for x in rows(c,"SELECT player FROM auctions WHERE seller=? AND status='pending'",(t['id'],))}
        t['players']=[p for p in t['players'] if p['id'] not in pending]
    s=new_match(fid,home,away,secrets.randbits(64),bool(f['playoff']))
    for t,source in zip(s['teams'],(home,away)):t['plan']=source['plan']
    c.execute('INSERT INTO matches VALUES(?,?,?,?)',(fid,enc(s),now()+18,'{}'));c.execute('INSERT OR REPLACE INTO match_origins VALUES(?,?)',(fid,enc(s)));c.execute("UPDATE fixtures SET status='live' WHERE id=?",(fid,))
def finish(c,fid,s):
    f=one(c,'SELECT * FROM fixtures WHERE id=?',(fid,))
    if f['status']=='complete':return
    c.execute("UPDATE fixtures SET status=? WHERE id=?",('complete' if s['phase']=='complete' else 'replay',fid))
    if s['phase']!='complete':
        # Preserve failed attempt in match state until replay scheduling; do not leave league stuck.
        c.execute('INSERT INTO replay_attempts VALUES(?,?,?)',(uid(),fid,enc(s)))
        c.execute('DELETE FROM match_steps WHERE match=?',(fid,));c.execute('DELETE FROM match_origins WHERE match=?',(fid,));c.execute('DELETE FROM matches WHERE id=?',(fid,))
        c.execute("UPDATE fixtures SET status='scheduled',scheduled=? WHERE id=?",(schedule_time(c,now()+1800,f['home'],f['away']),fid))
        return
    for side,t in enumerate(s['teams']):
        # Prototype cap uses ledger history, not client claims.
        count=one(c,"SELECT COUNT(*) n FROM ledger WHERE franchise=? AND reason='Match reward' AND time>=?",(t['id'],now()-86400))['n']
        week=one(c,"SELECT COUNT(*) n FROM ledger WHERE franchise=? AND reason='Match reward' AND time>=?",(t['id'],now()-604800))['n']
        if count<2 and week<10:tx(c,t['id'],'coins',20 if s['winner'] is None else 30 if s['winner']==side else 15,'Match reward',f'{fid}:reward:{t["id"]}')
    l=one(c,'SELECT * FROM leagues WHERE id=?',(f['league'],))
    if not one(c,"SELECT id FROM fixtures WHERE league=? AND status!='complete'",(l['id'],)):
        ms=[json.loads(x['state']) for x in rows(c,'SELECT m.state FROM matches m JOIN fixtures f ON f.id=m.id WHERE f.league=?',(l['id'],))]
        ids=[x['franchise'] for x in rows(c,'SELECT franchise FROM members WHERE league=?',(l['id'],))]
        table=standings(ids,ms)
        if not any(m['playoff'] for m in ms) and l['playoffs']:
            pairs=[(table[0]['id'],table[1]['id'])] if len(ids)==4 else [(table[0]['id'],table[3]['id']),(table[1]['id'],table[2]['id'])]
            for i,(h,a) in enumerate(pairs):c.execute('INSERT INTO fixtures VALUES(?,?,?,?,?,?,?,?)',(uid(),l['id'],99,h,a,schedule_time(c,now()+1800+i*30,h,a),'scheduled',1))
        elif l['playoffs'] and len(ids)>4 and len([m for m in ms if m['playoff']])==2:
            win=[m['teams'][m['winner']]['id'] for m in ms if m['playoff']]
            c.execute('INSERT INTO fixtures VALUES(?,?,?,?,?,?,?,?)',(uid(),l['id'],100,*win,schedule_time(c,now()+1800,*win),'scheduled',1))
        else:
            final=next((m for m in ms if m['playoff'] and one(c,'SELECT round FROM fixtures WHERE id=?',(m['id'],))['round']==(99 if len(ids)==4 else 100)),None)
            champion=final['teams'][final['winner']]['id'] if final else table[0]['id']
            runner=final['teams'][1-final['winner']]['id'] if final else table[1]['id']
            remaining=[x['id'] for x in table if x['id'] not in (champion,runner)]
            ranked=[champion,runner]+remaining
            rewards={4:[250,125,75,50],6:[375,185,110,75,50,50],8:[500,250,150,100,50,50,50,50],10:[500,250,150,100,50,50,50,50,50,50]}[len(ids)]
            for i,member in enumerate(ranked):tx(c,member,'coins',rewards[i],'League reward',f'{l["id"]}:reward:{member}')
            c.execute("UPDATE leagues SET status='completed',champion=? WHERE id=?",(champion,l['id']))
def advance(c,fid,extra=None,fast=False):
    row=one(c,'SELECT * FROM matches WHERE id=?',(fid,))
    if not row:raise ValueError('Match not available')
    s=json.loads(row['state']);commands=json.loads(row['commands']);commands.update(extra or {})
    if s['phase']!='live':return
    while s['phase']=='live':
        seq=s['sequence'];step_over(s,commands)
        digest=hashlib.sha256(enc(s).encode()).hexdigest()
        c.execute('INSERT INTO match_steps VALUES(?,?,?,?)',(fid,seq,enc(commands),digest))
        commands={}
        if not fast:break
    c.execute('UPDATE matches SET state=?,next_tick=?,commands=? WHERE id=?',(enc(s),now()+18,'{}',fid))
    if s['phase']!='live':finish(c,fid,s)
def state(c,fid=ME):
    f=one(c,'SELECT * FROM franchises WHERE id=?',(fid,));t=team(c,fid);r=reserved(c,fid)
    listings=rows(c,"SELECT a.*,p.data,(SELECT COUNT(*) FROM bids WHERE auction=a.id) bidders FROM auctions a JOIN players p ON p.id=a.player WHERE a.status IN ('open','pending') ORDER BY a.ends")
    for a in listings:
        a['player_data']=json.loads(a.pop('data'))
        own=one(c,'SELECT max_bid FROM bids WHERE auction=? AND bidder=?',(a['id'],fid))
        a['my_maximum']=own['max_bid'] if own else None
    ls=rows(c,'SELECT l.*, (SELECT COUNT(*) FROM members WHERE league=l.id) joined, EXISTS(SELECT 1 FROM members WHERE league=l.id AND franchise=?) mine FROM leagues l',(fid,))
    ls=[l for l in ls if l['visibility']=='public' or l['mine']]
    for l in ls:
        if l['commissioner']==fid and l['status']=='recruiting':
            inv=one(c,'SELECT code FROM invites WHERE league=?',(l['id'],))
            if inv:l['invite_code']=inv['code']
    fs=rows(c,'SELECT f.*,h.name home_name,a.name away_name FROM fixtures f JOIN franchises h ON h.id=f.home JOIN franchises a ON a.id=f.away ORDER BY scheduled')
    fs=[f for f in fs if f['league'] in {l['id'] for l in ls}]
    standings_map={}
    for l in ls:
        ids=[x['franchise'] for x in rows(c,'SELECT franchise FROM members WHERE league=?',(l['id'],))]
        ms=[json.loads(x['state']) for x in rows(c,'SELECT m.state FROM matches m JOIN fixtures f ON f.id=m.id WHERE f.league=?',(l['id'],))]
        standings_map[l['id']]=standings(ids,ms)
    active=one(c,"SELECT m.state,m.next_tick,m.commands FROM matches m JOIN fixtures f ON f.id=m.id WHERE (f.home=? OR f.away=?) ORDER BY CASE WHEN f.status='live' THEN 0 ELSE 1 END,f.scheduled DESC LIMIT 1",(fid,fid))
    match=json.loads(active['state']) if active else None
    # Never send seed or future random state to clients.
    if match:
        match.pop('seed',None)
        match['next_tick']=active['next_tick'];match['queued_command']=json.loads(active['commands']).get(str(next(i for i,t in enumerate(match['teams']) if t['id']==fid)))
        for t in match['teams']:
            if t['id']!=fid:t.pop('plan',None)
    return dict(demo=not AUTH_REQUIRED,server_time=now(),transfers=rows(c,"SELECT a.id,a.status,a.price,a.player,a.seller,a.leader FROM auctions a WHERE a.status NOT IN ('open','pending') AND (a.seller=? OR a.leader=? OR EXISTS(SELECT 1 FROM bids b WHERE b.auction=a.id AND b.bidder=?)) ORDER BY ends DESC LIMIT 50",(fid,fid,fid)),equipment={x['category']:x['item'] for x in rows(c,'SELECT category,item FROM equipment WHERE franchise=?',(fid,))},manager=fid,franchise={**f,'credits_available':f['credits']-r['amount'],'reserved':r['amount'],'slots_reserved':r['slots']},team=t,market=listings,leagues=ls,fixtures=fs,standings=standings_map,franchises=rows(c,'SELECT id,name FROM franchises'),match=match,cosmetics=rows(c,'SELECT * FROM cosmetics'),inventory=[x['item'] for x in rows(c,'SELECT item FROM inventory WHERE franchise=?',(fid,))],ledger=rows(c,'SELECT * FROM ledger WHERE franchise=? ORDER BY time DESC LIMIT 70',(fid,)))
def action(c,path,b,fid=ME):
    if path=='/api/bid':return bid(c,fid,b['auction'],b['maximum'])
    if path=='/api/list':return {'id':list_auction(c,fid,b['player'],int(b['reserve']))}
    if path=='/api/settle-demo':
        a=one(c,'SELECT leader FROM auctions WHERE id=?',(b['auction'],))
        if not a or a['leader']!=fid:raise ValueError('Only the leading demo bidder can settle early')
        settle(c,b['auction'],True);return {}
    if path=='/api/lineup':
        ps=owned(c,fid)
        if not valid_xi(ps,b['xi'],b['bench']):raise ValueError('XI requires wicketkeeper, five bowlers and five distinct substitutes')
        c.execute('UPDATE franchises SET xi=?,bench=? WHERE id=?',(enc(b['xi']),enc(b['bench']),fid));return {}
    if path=='/api/plan':
        plan=b['plan']
        if plan.get('bat') not in ('adaptive','safe','balanced','attack') or plan.get('bowl') not in ('adaptive','balanced','attack','defend') or plan.get('impact') not in ('manual','adaptive'):raise ValueError('Invalid plan')
        c.execute('UPDATE franchises SET plan=? WHERE id=?',(enc({k:plan[k] for k in ('bat','bowl','impact')}),fid));return {}
    if path=='/api/release':
        p=one(c,'SELECT data FROM players WHERE id=? AND owner=?',(b['player'],fid))
        if not p:raise ValueError('Player not owned')
        if player_locked(c,b['player']) or one(c,"SELECT id FROM auctions WHERE player=? AND status IN ('open','pending')",(b['player'],)):raise ValueError('Player is locked or listed')
        remaining=[x for x in owned(c,fid) if x['id']!=b['player']]
        xi,bench=default_lineup(remaining)
        if not valid_xi(remaining,xi,bench):raise ValueError('Release would leave an invalid squad')
        # No compensation, no re-created player. Preserve ID for historical scorecards.
        c.execute('UPDATE players SET owner=NULL,data=? WHERE id=?',(enc({**json.loads(p['data']),'released':True}),b['player']))
        return {}
    if path=='/api/train':
        p=one(c,'SELECT data FROM players WHERE id=? AND owner=?',(b['player'],fid));
        if not p:raise ValueError('Player not owned')
        v=json.loads(p['data']);train(v,b['skill'],int(time.time()//604800));c.execute('UPDATE players SET data=? WHERE id=?',(enc(v),b['player']));return {}
    if path in ('/api/create-league','/api/join','/api/join-private'):
        count=one(c,"SELECT COUNT(*) n FROM members m JOIN leagues l ON l.id=m.league WHERE m.franchise=? AND l.status IN ('active','recruiting')",(fid,))['n']
        if count>=3:raise ValueError('Three active or recruiting leagues maximum')
    if path=='/api/create-league':
        cap=int(b['capacity']);frequency=int(b['frequency']);name=b['name'].strip();vis=b['visibility']
        if cap not in (4,6,8,10) or frequency not in (1,2,3,7) or not 2<=len(name)<=50 or vis not in ('public','private'):raise ValueError('Invalid league settings')
        lid=uid();c.execute('INSERT INTO leagues VALUES(?,?,?,?,?,?,?,?,?)',(lid,name,fid,cap,vis,frequency,int(b.get('playoffs',True)),'recruiting',None));c.execute('INSERT INTO members VALUES(?,?)',(lid,fid))
        if vis=='private':c.execute('INSERT INTO invites VALUES(?,?)',(lid,secrets.token_urlsafe(9)))
        return {'id':lid}
    if path=='/api/join-private':
        inv=one(c,'SELECT league FROM invites WHERE code=?',(b['code'].strip(),))
        if not inv:raise ValueError('Invalid invite code')
        b={**b,'league':inv['league']}
    if path in ('/api/join','/api/join-private'):
        l=one(c,'SELECT * FROM leagues WHERE id=?',(b['league'],))
        if not l or l['status']!='recruiting' or (l['visibility']=='private' and path!='/api/join-private'):raise ValueError('League not open')
        if one(c,'SELECT COUNT(*) n FROM members WHERE league=?',(l['id'],))['n']>=l['capacity']:raise ValueError('League full')
        c.execute('INSERT OR IGNORE INTO members VALUES(?,?)',(l['id'],fid))
        if one(c,'SELECT COUNT(*) n FROM members WHERE league=?',(l['id'],))['n']==l['capacity']:start_league(c,l['id'])
        return {}
    if path=='/api/leave-recruiting':
        l=one(c,'SELECT * FROM leagues WHERE id=?',(b['league'],))
        if not l or l['status']!='recruiting' or not one(c,'SELECT franchise FROM members WHERE league=? AND franchise=?',(b['league'],fid)):raise ValueError('Only your recruiting leagues can be left')
        c.execute('DELETE FROM members WHERE league=? AND franchise=?',(l['id'],fid))
        remain=rows(c,'SELECT franchise FROM members WHERE league=? ORDER BY franchise',(l['id'],))
        if not remain:c.execute("UPDATE leagues SET status='cancelled' WHERE id=?",(l['id'],))
        elif l['commissioner']==fid:
            c.execute('UPDATE leagues SET commissioner=? WHERE id=?',(remain[0]['franchise'],l['id']))
            if l['visibility']=='private':c.execute('INSERT OR REPLACE INTO invites VALUES(?,?)',(l['id'],secrets.token_urlsafe(9)))
        return {}
    if path=='/api/fill-demo':
        l=one(c,'SELECT * FROM leagues WHERE id=? AND commissioner=?',(b['league'],fid))
        if not l or l['status']!='recruiting':raise ValueError('League unavailable')
        for f in rows(c,"SELECT id FROM franchises WHERE id NOT IN (SELECT franchise FROM members WHERE league=?) AND (SELECT COUNT(*) FROM members m JOIN leagues l ON l.id=m.league WHERE m.franchise=franchises.id AND l.status IN ('active','recruiting'))<3",(l['id'],)):
            if one(c,'SELECT COUNT(*) n FROM members WHERE league=?',(l['id'],))['n']>=l['capacity']:break
            c.execute('INSERT INTO members VALUES(?,?)',(l['id'],f['id']))
        start_league(c,l['id']);return {}
    if path=='/api/start-demo':
        fixture=one(c,'SELECT home,away FROM fixtures WHERE id=?',(b['fixture'],))
        if not fixture or fid not in (fixture['home'],fixture['away']):raise ValueError('Fixture unavailable')
        start_match(c,b['fixture'],True);return {}
    if path in ('/api/advance','/api/finish-demo','/api/command'):
        row=one(c,'SELECT m.* FROM matches m JOIN fixtures f ON f.id=m.id WHERE m.id=? AND (f.home=? OR f.away=?)',(b['match'],fid,fid))
        if not row:raise ValueError('Match unavailable')
        s=json.loads(row['state']);side=str(next(i for i,t in enumerate(s['teams']) if t['id']==fid));command=b.get('command',{})
        if s['phase']!='live':raise ValueError('Match has completed')
        if path in ('/api/command','/api/advance'):
            if b.get('expected_sequence')!=s['sequence']:raise ValueError('Decision window expired; refresh match')
            if path=='/api/command' and now()>=row['next_tick']:raise ValueError('Decision window closed; refresh match')
        if path=='/api/command':
            commands=json.loads(row['commands']);commands[side]=command
            step_over(copy.deepcopy(s),commands) # prevalidate without advancing authoritative state
            c.execute('UPDATE matches SET commands=? WHERE id=?',(enc(commands),b['match']));return {}
        advance(c,b['match'],{side:command} if command else None,path=='/api/finish-demo');return {}
    if path=='/api/equip':
        item=one(c,'SELECT c.* FROM cosmetics c JOIN inventory i ON i.item=c.id WHERE i.franchise=? AND c.id=?',(fid,b['item']))
        if not item:raise ValueError('Cosmetic not owned')
        c.execute('INSERT OR REPLACE INTO equipment VALUES(?,?,?)',(fid,item['category'],item['id']));return {}
    if path=='/api/buy-cosmetic':
        p=one(c,'SELECT * FROM cosmetics WHERE id=?',(b['item'],))
        if not p:raise ValueError('Unknown cosmetic')
        if one(c,'SELECT * FROM inventory WHERE franchise=? AND item=?',(fid,p['id'])):raise ValueError('Already owned')
        tx(c,fid,'coins',-p['price'],'Cosmetic purchase',f'item:{fid}:{p["id"]}');c.execute('INSERT INTO inventory VALUES(?,?)',(fid,p['id']));return {}
    raise ValueError('Unknown action')
def verify_replay(c,fid):
    origin=one(c,'SELECT state FROM match_origins WHERE match=?',(fid,))
    last=one(c,'SELECT state FROM matches WHERE id=?',(fid,))
    if not origin or not last:raise ValueError('No match replay')
    s=json.loads(origin['state'])
    for row in rows(c,'SELECT * FROM match_steps WHERE match=? ORDER BY seq',(fid,)):
        if s['sequence']!=row['seq']:raise ValueError('Replay sequence gap')
        step_over(s,json.loads(row['commands']))
        if hashlib.sha256(enc(s).encode()).hexdigest()!=row['checksum']:raise ValueError('Replay checksum mismatch')
    if s!=json.loads(last['state']):raise ValueError('Replay final state mismatch')
    return True
def run_job(kind,ref,fn):
    with db(True) as c:
        err=one(c,'SELECT * FROM job_errors WHERE kind=? AND ref=?',(kind,ref))
        if err and err['next_retry']>now():return
        c.execute('SAVEPOINT work')
        try:
            fn(c);c.execute('RELEASE work')
            c.execute('DELETE FROM job_errors WHERE kind=? AND ref=?',(kind,ref))
        except Exception:
            c.execute('ROLLBACK TO work');c.execute('RELEASE work')
            attempts=1+(err['attempts'] if err else 0)
            c.execute('INSERT OR REPLACE INTO job_errors VALUES(?,?,?,?)',(kind,ref,attempts,now()+min(300,2**min(attempts,8))))
def worker_once():
    run_job('lifecycle','global',lifecycle)
    with db() as c:
        a=rows(c,"SELECT id FROM auctions WHERE status IN ('open','pending') AND ends<=?",(now(),))
        f=rows(c,"SELECT id FROM fixtures WHERE status='scheduled' AND scheduled<=? ORDER BY scheduled LIMIT 32",(now(),))
        m=rows(c,"SELECT m.id FROM matches m JOIN fixtures f ON f.id=m.id WHERE f.status='live' AND next_tick<=?",(now(),))
    for x in a:run_job('auction',x['id'],lambda c: settle(c,x['id']))
    for x in f:
        def start(c):
            r=one(c,'SELECT status FROM fixtures WHERE id=?',(x['id'],))
            if r and r['status']=='scheduled':start_match(c,x['id'])
        run_job('fixture',x['id'],start)
    for x in m:
        def tick(c):
            r=one(c,'SELECT next_tick FROM matches WHERE id=?',(x['id'],))
            if r and r['next_tick']<=now():advance(c,x['id'])
        run_job('match',x['id'],tick)
def worker():
    while True:
        try:worker_once()
        except Exception:print('worker loop failed',flush=True)
        time.sleep(2)
class Handler(BaseHTTPRequestHandler):
    def demo_identity(self,c):
        if AUTH_REQUIRED:
            header=self.headers.get('Authorization','')
            if not header.startswith('Bearer '):raise PermissionError('Sign in required')
            return session_identity(c,header[7:])
        fid=self.headers.get('X-Demo-Manager','m1')
        if not one(c,'SELECT id FROM franchises WHERE id=?',(fid,)):raise ValueError('Unknown demo manager')
        return fid
    def answer(self,data,status=200):
        b=enc(data).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
    def do_GET(self):
        path=urlparse(self.path).path
        try:
            if path=='/api/config':self.answer({'auth_required':AUTH_REQUIRED})
            elif path=='/api/state':
                with db() as c:self.answer(state(c,self.demo_identity(c)))
            elif path=='/api/economy':
                if AUTH_REQUIRED:raise PermissionError('Developer only')
                self.answer(economy_run(clubs=1000,policy=True))
            else:
                file=(ROOT/'web'/('index.html' if path=='/' else path.lstrip('/'))).resolve()
                if not file.is_relative_to(ROOT/'web') or not file.is_file():self.send_error(404);return
                b=file.read_bytes();self.send_response(200);self.send_header('Content-Type',mimetypes.guess_type(file)[0] or 'application/octet-stream');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
        except PermissionError as e:self.answer({'error':str(e)},401)
        except Exception as e:self.answer({'error':'Server error'},500)
    def do_POST(self):
        try:
            size=int(self.headers.get('Content-Length','0'))
            if size<0 or size>65536:raise ValueError('Request too large')
            b=json.loads(self.rfile.read(size) or b'{}')
            if not isinstance(b,dict):raise ValueError('Expected JSON object')
            path=urlparse(self.path).path
            if path=='/api/login':
                if not AUTH_REQUIRED:raise PermissionError('Login disabled in demo mode')
                if not isinstance(b.get('password'),str) or not isinstance(b.get('manager'),str) or len(b['password'])>128 or len(b['manager'])>64:raise PermissionError('Invalid login')
                with LOGIN_LOCK:
                    t=time.monotonic();ip=self.client_address[0]
                    for key,v in list(LOGIN_ATTEMPTS.items()):
                        if t-v[0]>60:del LOGIN_ATTEMPTS[key]
                    start,n=LOGIN_ATTEMPTS.get(ip,(t,0))
                    if n>=8:raise PermissionError('Try again later')
                    LOGIN_ATTEMPTS[ip]=(start,n+1)
                with db(True) as c:token=authenticate(c,b['manager'],b['password'])
                self.answer({'token':token});return
            if AUTH_REQUIRED and path in DEMO_ENDPOINTS:raise PermissionError('Demo operation disabled')
            key=b.get('request_id')
            if not isinstance(key,str) or not 1<=len(key)<=128:raise ValueError('Request ID required')
            with db(True) as c:
                fid=self.demo_identity(c); key=f'{fid}:{key}' if key else None
                old=one(c,'SELECT result FROM requests WHERE id=?',(key,)) if key else None
                fingerprint=hashlib.sha256(json.dumps([urlparse(self.path).path,{k:v for k,v in b.items() if k!='request_id'}],sort_keys=True).encode()).hexdigest()
                if old:
                    receipt=json.loads(old['result'])
                    if receipt.get('fingerprint')!=fingerprint:raise ValueError('Request ID already used for different action')
                    result=receipt['result']
                else:
                    result=action(c,path,b,fid)
                    if path in ('/api/lineup','/api/plan','/api/train','/api/bid','/api/command','/api/join','/api/join-private','/api/create-league'):activity(c,fid)
                    if key:c.execute('INSERT INTO requests VALUES(?,?)',(key,enc({'fingerprint':fingerprint,'result':result})))
            self.answer({'ok':True,'result':result})
        except (ValueError,KeyError,TypeError,AttributeError,sqlite3.IntegrityError) as e:self.answer({'error':str(e)},400)
        except PermissionError as e:self.answer({'error':str(e)},401)
        except Exception as e:self.answer({'error':'Server error'},500)
if __name__=='__main__':
    init()
    if len(sys.argv)>2 and sys.argv[1]=='provision':
        with db(True) as c:provision(c,sys.argv[2],getpass.getpass('Password (12+ chars): '))
        print('Credential provisioned');sys.exit(0)
    with db(True) as c:lifecycle(c)
    threading.Thread(target=worker,daemon=True).start()
    port=int(os.environ.get('PORT','8765'));print(f'Prototype listening on http://127.0.0.1:{port}',flush=True);ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()
