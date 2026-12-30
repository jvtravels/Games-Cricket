"""V3 conservative policy shared by simulation and live feeder. Integer units only."""
GRANT=75
WALLET_GRANT_CAP=700
SUPPLY_FRACTION=.45
AUCTION_FEE=.05
def credit_grant(balance):return max(0,min(GRANT,WALLET_GRANT_CAP-balance))
def lot_budget(active,free_slots,net_issuance=0):
    if active<=0 or free_slots<=0:return 0
    # Four-week supply quota. Smooth response to net minting; max 60% of available slots.
    fraction=max(.15,min(.65,SUPPLY_FRACTION+net_issuance/max(1,active*GRANT)*.15))
    return min(max(1,round(active*fraction)),max(1,round(free_slots*.60)),free_slots)

def cosmetics_for_quarter(q):
    return [(f'quarter{q}-{j}',f'Club Collection {q+1} · {name}',price,category)
            for j,(name,price,category) in enumerate((('Jersey',350,'Jersey'),('Match theme',650,'Match theme')))]
