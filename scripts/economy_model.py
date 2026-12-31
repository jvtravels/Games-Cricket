"""ECONOMY MODEL (candidate analysis, NOT a measurement and NOT a validation).
Archetype shares, join/buy/sell rates and price spreads are ASSUMPTIONS made by the author;
no real-player data exists. Use only to compare fee levels against each other.
Run: python3 -I scripts/economy_model.py   (seeded, deterministic)."""
import random,statistics as st
random.seed(7)
# MODEL, not measurement. Assumptions are explicit and labelled in the PRD.
CYCLES=13  # 52 weeks of 28-day cycles
ARCH={ # name: (share, leagues wanted per cycle, buys/cycle, mean price, sales/cycle, mean sale price)
 'casual':(0.45,1,0.5,60,0.3,50),
 'active':(0.40,3,1.5,70,1.0,60),
 'heavy' :(0.15,8,3.0,75,2.0,65)}
def run(fee,grant=75,cap=700,start=400):
    blocked=wanted=0; users=[];sinkCR=0;ends=[]
    for _ in range(4000):
        r=random.random();acc=0
        for n,(sh,*rest) in ARCH.items():
            acc+=sh
            if r<=acc: a=ARCH[n];name=n;break
        _,J,B,P,S,SP=a
        cr=start;
        for c in range(CYCLES):
            cr+=max(0,min(grant,cap-cr))
            # sales income (net of 5%)
            for _ in range(int(S)+(random.random()<S%1)):
                cr+=round(SP*random.uniform(.7,1.3)*.95)
            # joins first (priority to competition), then purchases
            for _ in range(int(J)+(random.random()<J%1)):
                wanted+=1
                if cr>=fee: cr-=fee;sinkCR+=fee
                else: blocked+=1
            for _ in range(int(B)+(random.random()<B%1)):
                p=round(P*random.uniform(.6,1.5))
                if cr>=p: cr-=p
        ends.append((name,cr))
    by={}
    for n,c in ends: by.setdefault(n,[]).append(c)
    return blocked/wanted, {n:(round(st.median(v)),round(sum(1 for x in v if x<40)/len(v),3)) for n,v in by.items()}
print('fee  blocked_share  median_end_CR / share_below_40CR per archetype')
for f in (0,5,10,15,20):
    b,e=run(f);print(f'{f:>3}  {b:6.3%}  {e}')
# Coin flow deterministic upper bounds
w=30; per_week=10*w; per28=per_week*4
print('coin faucet max/28d from matches',per28)
cat=[('jersey',250),('crest',200),('profile',400),('theme',500),('stadium',800)]
base=sum(p for _,p in cat);print('base catalogue',base,'quarter drop 350+650=',1000)
# months to buy whole base catalogue + 1 drop per quarter at various earn rates
for name,rate in (('casual 4 reward/28d',4*20),('active 20/28d',20*22),('max 40/28d',per28)):
    print(name,'coins/28d',rate,'cycles to base catalogue',round(base/rate,1))
# yearly accumulation vs yearly catalogue spend
for name,rate in (('casual',80),('active',440),('max',1200)):
    yr=rate*13; spend=base+4*1000
    print(name,'year income',yr,'catalogue spend available',spend,'net accumulation',yr-spend)
