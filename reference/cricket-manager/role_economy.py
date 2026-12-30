"""Role-aware synthetic simulation. V3 policy, ownership conservation and two ledgers."""
from economy_policy import credit_grant,lot_budget,AUCTION_FEE,cosmetics_for_quarter
from engine import ROLES
import random,json,statistics,sys
def legal(r):
    return len(r)>=16 and any(p[1]=='Wicketkeeper' for p in r) and sum(p[1] in ('All-rounder','Fast bowler','Spinner') for p in r)>=5
def run(seed,clubs=1000,cycles=13,churn=.015,spend=.30,release=.55):
    rng=random.Random(seed);serial=0;minted=0;removed=0
    def player(role,skill):
        nonlocal serial,minted
        serial+=1;minted+=1
        return (serial,role,skill)
    rosters=[[player(role,rng.randint(64,80)) for role in ROLES] for _ in range(clubs)]
    wallet=[400]*clubs;coins=[250]*clubs;active=[True]*clubs;inventory=[set() for _ in range(clubs)]
    issued=burn=coin_issue=coin_burn=transactions=0;history=[]
    for cycle in range(cycles):
        for i in range(clubs):
            if active[i] and rng.random()<churn:active[i]=False
            elif not active[i] and rng.random()<.08:active[i]=True
        ids=[i for i in range(clubs) if active[i]];inc=0
        if cycle:
            for i in ids:
                grant=credit_grant(wallet[i]);wallet[i]+=grant;inc+=grant
        issued+=inc
        for i in ids:
            if len(rosters[i])>=20 and rng.random()<release:
                for p in sorted(rosters[i],key=lambda p:p[2]):
                    rest=[q for q in rosters[i] if q!=p]
                    if legal(rest):rosters[i]=rest;removed+=1;break
        slots=sum(22-len(rosters[i]) for i in ids)
        lots=lot_budget(len(ids),slots,history[-1]['net'] if history else 0)
        price_list=[];system_spend=fee_total=system_sales=user_sales=0
        def gain(b,role,skill):
            same=[p[2] for p in rosters[b] if p[1]==role]
            return skill-min(same or [58])
        for _ in range(lots):
            if not ids:break
            role=rng.choice(tuple(dict.fromkeys(ROLES)));skill=rng.randint(65,87);offers=[]
            for b in rng.sample(ids,min(12,len(ids))):
                g=gain(b,role,skill)
                if len(rosters[b])<22 and g>=3:
                    bid=min(wallet[b],round((30+g*5+skill*.45)*rng.uniform(.75,1.25)))
                    if bid>=40:offers.append((bid,b))
            if not offers:continue
            offers.sort(reverse=True);maximum,b=offers[0];price=min(maximum,offers[1][0]+5 if len(offers)>1 else 40)
            wallet[b]-=price;rosters[b].append(player(role,skill));system_spend+=price;system_sales+=1;price_list.append(price)
        for _ in range(clubs//2):
            if len(ids)<2:break
            s,b=rng.sample(ids,2)
            if len(rosters[s])<=16 or len(rosters[b])>=22:continue
            p=rng.choice(rosters[s]);rest=[q for q in rosters[s] if q!=p]
            if not legal(rest):continue
            g=gain(b,p[1],p[2]);price=round(30+max(0,g)*5+p[2]*.45)
            if g<3 or wallet[b]<price:continue
            fee=round(price*AUCTION_FEE);wallet[b]-=price;wallet[s]+=price-fee;fee_total+=fee
            rosters[s]=rest;rosters[b].append(p);user_sales+=1
        ci=cb=0
        for i in ids:
            reward=sum(rng.choice([15,20,30]) for _ in range(rng.randint(3,10)))+(rng.choice([50,125,250]) if rng.random()<.3 else 0);coins[i]+=reward;ci+=reward
            # Seasonal releases: five unique initial cosmetics, plus 2 per quarter.
            catalog=[(f'base{j}',p) for j,p in enumerate((200,250,400,500,800))]
            catalog += [(id,price) for q in range(cycle//3+1) for id,name,price,category in cosmetics_for_quarter(q)]
            eligible=[(id,p) for id,p in catalog if id not in inventory[i] and coins[i]>=p]
            if eligible and rng.random()<spend:
                id,p=rng.choice(eligible);inventory[i].add(id);coins[i]-=p;cb+=p
        coin_issue+=ci;coin_burn+=cb;burn+=system_spend+fee_total;transactions+=system_sales+user_sales
        owned=[p[0] for r in rosters for p in r]
        assert len(owned)==len(set(owned))==minted-removed
        assert all(legal(r) and len(r)<=22 for r in rosters)
        assert sum(wallet)==400*clubs+issued-burn and min(wallet)>=0
        assert sum(coins)==250*clubs+coin_issue-coin_burn and min(coins)>=0
        history.append(dict(week=(cycle+1)*4,active=len(ids),credits=sum(wallet),net=inc-system_spend-fee_total,issued=inc,burned=system_spend+fee_total,system_sales=system_sales,user_sales=user_sales,offered=lots,median_price=statistics.median(price_list) if price_list else 0,liquid_active=sum(wallet[i]>=100 for i in ids)/max(1,len(ids)),dormant_share=sum(wallet[i] for i in range(clubs) if not active[i])/max(1,sum(wallet)),top10_share=sum(sorted(wallet)[-max(1,clubs//10):])/max(1,sum(wallet)),full_squads=sum(len(r)==22 for r in rosters),median_coins=statistics.median(coins),coin_minted=ci,coin_spent=cb))
    return dict(seed=seed,clubs=clubs,cycles=cycles,churn=churn,spend=spend,release=release,initial=400*clubs,issued=issued,burn=burn,ending=sum(wallet),transactions=transactions,coin_initial=250*clubs,coin_issued=coin_issue,coin_burn=coin_burn,coin_ending=sum(coins),minted_players=minted,released_players=removed,history=history,invariants_passed=True)
if __name__=='__main__':
 scenarios={'standard':{},'high_churn':{'churn':.08},'low_spend':{'spend':.10},'no_spend':{'spend':0},'low_release':{'release':.15}}
 report={k:[run(seed,**v) for seed in (22,37,81,119,208)] for k,v in scenarios.items()}
 print(json.dumps(report,indent=2))
