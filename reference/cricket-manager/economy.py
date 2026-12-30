"""Synthetic stress test: explicit ownership, roster slots, active/dormant clubs and coin sinks."""
import random,json,statistics
from economy_policy import credit_grant,lot_budget,GRANT,WALLET_GRANT_CAP
def run(seed=22,clubs=1000,cycles=13,grant=100,fee=.05,supply=.50,adaptive=False,churn=.015,coin_spend=.30,policy=False):
    r=random.Random(seed);wallet=[400]*clubs;coins=[250]*clubs
    roster=[[r.randint(60,80) for _ in range(18)] for _ in range(clubs)]
    inventory=[set() for _ in range(clubs)];active=[True]*clubs;initial=sum(wallet);coin_initial=sum(coins)
    issued=burn=transactions=ci=cb=0;history=[]
    for cycle in range(cycles):
        for i in range(clubs):
            if active[i] and r.random()<churn:active[i]=False
            elif not active[i] and r.random()<.08:active[i]=True
        # Backend grants all clubs up to cap; dormant balances tracked separately.
        incoming=0
        for i,w in enumerate(wallet):
            delta=(credit_grant(w) if active[i] else 0) if policy else max(0,min(grant,1000-w));wallet[i]+=delta;incoming+=delta
        issued+=incoming
        ids=[i for i in range(clubs) if active[i]]
        prices=[];sales=system=fees=spent=0
        # Real purchases add a player; no automatic deletion or free sellable replacement.
        # Explicit releases (modeled as retirement/release, no proceeds) create slots above legal minimum.
        released=0
        for i in ids:
            if len(roster[i])>=20 and r.random()<.55:
                roster[i].remove(min(roster[i]));released+=1
        lots=round(clubs*supply)
        if adaptive and history:
            lots=round(clubs*max(.15,min(.95,supply+history[-1]['net_change']/max(1,clubs*grant)*.25)))
            lots=min(lots,round(sum(len(roster[i])<22 for i in ids)*.65))
        if policy:lots=lot_budget(len(ids),sum(22-len(roster[i]) for i in ids),history[-1]['net_change'] if history else 0)
        for _ in range(lots):
            if not ids:break
            skill=r.randint(65,87);buyers=r.sample(ids,min(12,len(ids)));offers=[]
            for b in buyers:
                gain=skill-min(roster[b])
                if len(roster[b])<22 and gain>=3:
                    value=round((30+gain*5+skill*.45)*r.uniform(.75,1.25))
                    bid=min(wallet[b],value)
                    if bid>=40:offers.append((bid,b))
            if not offers:continue
            offers.sort(reverse=True);maximum,buyer=offers[0];price=min(maximum,offers[1][0]+5 if len(offers)>1 else 40)
            wallet[buyer]-=price;roster[buyer].append(skill);system+=1;spent+=price;prices.append(price)
        for _ in range(clubs//2):
            if len(ids)<2:break
            seller,buyer=r.sample(ids,2)
            if len(roster[seller])<=16 or len(roster[buyer])>=22:continue
            skill=r.choice(roster[seller]);gain=skill-min(roster[buyer]);price=round(30+max(0,gain)*5+skill*.45)
            if gain<3 or wallet[buyer]<price:continue
            cut=round(price*fee);wallet[buyer]-=price;wallet[seller]+=price-cut;fees+=cut
            roster[seller].remove(skill);roster[buyer].append(skill);sales+=1
        # Cosmetic-only scenario: assumed matches and league completion, not forecast.
        earned=removed=0
        for i in ids:
            reward=sum(r.choice([15,20,30]) for _ in range(r.randint(3,10)))+(r.choice([50,125,250]) if r.random()<.3 else 0)
            coins[i]+=reward;earned+=reward
            if r.random()<coin_spend:
                available=[p for p in (200,250,400,500,800) if p not in inventory[i] and coins[i]>=p]
                if available:
                    price=r.choice(available);coins[i]-=price;removed+=price;inventory[i].add(price)
        ci+=earned;cb+=removed;burn+=fees+spent;transactions+=sales+system
        assert sum(wallet)==initial+issued-burn and sum(coins)==coin_initial+ci-cb
        assert all(16<=len(x)<=22 for x in roster)
        history.append(dict(week=(cycle+1)*4,issued=incoming,system_spend=spent,fees=fees,net_change=incoming-spent-fees,median_balance=round(statistics.median(wallet)),median_price=statistics.median(prices) if prices else 0,sold=system,offered=lots,user_sales=sales,liquid_share=round(sum(w>=100 for w in wallet)/clubs,3),top10_share=round(sum(sorted(wallet)[-max(1,clubs//10):])/max(1,sum(wallet)),3),active=len(ids),dormant_credit_share=round(sum(w for i,w in enumerate(wallet) if not active[i])/max(1,sum(wallet)),3),full_squads=sum(len(x)==22 for x in roster),released=released,coins_issued=earned,coins_burned=removed,coin_median=round(statistics.median(coins))))
    return dict(seed=seed,clubs=clubs,cycles=cycles,grant=grant,fee=fee,supply=supply,adaptive=adaptive,churn=churn,coin_spend=coin_spend,policy=policy,initial=initial,issued=issued,burn=burn,ending=sum(wallet),transactions=transactions,history=history,coin_initial=coin_initial,coin_issued=ci,coin_burn=cb,coin_ending=sum(coins),ledger_balanced=True)
if __name__=='__main__':
 print(json.dumps({k:run(**v) for k,v in {'scarcity':dict(supply=.18),'baseline':dict(supply=.50),'adaptive':dict(supply=.70,adaptive=True),'high_churn':dict(supply=.70,adaptive=True,churn=.08),'low_cosmetic_spend':dict(supply=.70,adaptive=True,coin_spend=.1)}.items()},indent=2))
