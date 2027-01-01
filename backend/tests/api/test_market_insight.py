"""Market intelligence (MI): bid insight, player comparison, market trends and transfer review.

Read-only guidance built from public market data and the public engine rules. Never exposes other
bidders, their maxima, a player's private retirement age or any other club's money."""
import json
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.money import fee_lakh
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr, _list
from tests.api.test_settlement import _end, _settle


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _pid(engine: Engine, aid: str) -> str:
    with engine.connect() as c:
        return str(c.execute(text("select player_id from auctions where id=:a"), {"a": aid}).scalar_one())


def _set(engine: Engine, pid: str, **cols: Any) -> None:
    sets = ", ".join(f"{k}=:{k}" for k in cols)
    with engine.begin() as c:
        c.execute(text(f"update players set {sets} where id=:p"), {"p": pid, **cols})


def _insight(client: TestClient, m: Mgr, aid: str) -> dict[str, Any]:
    r = client.get(f"/v1/market/auctions/{aid}/insight", headers=auth(m.tok))
    assert r.status_code == 200, r.text
    return r.json()  # type: ignore[no-any-return]


def _sell_comparable(client: TestClient, engine: Engine, s: Mgr, b: Mgr, like: str, price: int) -> str:
    aid = _list(client, engine, s, reserve=price)
    sold = _pid(engine, aid)
    with engine.begin() as c:
        c.execute(text("update players set role=(select role from players where id=:p), "
                       "rating=(select rating from players where id=:p) where id=:q"), {"p": like, "q": sold})
    assert b.bid(aid, price).status_code == 200
    _end(engine, aid)
    assert _settle(engine, aid) == "sold"
    with engine.begin() as c:  # hand the player back; callers pass a fresh seller each time, since the retyped
        # player would eventually leave one seller's squad unbalanced and its next listing would be refused
        c.execute(text("update players set club_id=:s, starter_lock_until=null where id=:q"), {"s": s.cid, "q": sold})
    return sold


def test_insight_valuation_comparables_budget_and_development(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b, other = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    pid = _pid(engine, aid)
    # rated above any starter (max 84) so sales left by other tests never count as comparables
    _set(engine, pid, age=22, rating=97, potential=99, batting=97, bowling=40, role="Anchor")
    i = _insight(client, b, aid)
    assert i["auction_id"] == aid and i["player_id"] == pid
    assert i["valuation"]["confidence"] == "none" and i["comparables"] == []
    assert i["budget"] == {"purse_available": 4000, "purse_reserved": 0, "held_here": 0, "min_next_bid_lakh": 100,
                           "squad_size": 18, "squad_max": 22}
    d = i["development"]
    assert d == {"rating": 97, "potential": 99, "room": 2, "xp_per_session": 100, "prime_years_left": 8,
                 "declining": False, "max_gain_per_cycle": 4, "note": d["note"]}
    assert d["note"]
    # three comparable sales give a valuation and a list of comparables with prices, never clubs or bidders
    for price in (150, 300, 600):
        _sell_comparable(client, engine, mk(), other, pid, price)
    i = _insight(client, b, aid)
    assert i["valuation"]["typical_lakh"] == 300 and i["valuation"]["sample_size"] == 3
    comps = i["comparables"]
    assert sorted(c["price_lakh"] for c in comps) == [150, 300, 600]
    assert set(comps[0]) == {"player_id", "name", "role", "age", "rating", "price_lakh", "sold_at"}
    raw = json.dumps(i).lower()
    for secret in ("retire", "seller_name", "bidder", "club_name", "email"):
        assert secret not in raw, secret
    # my own bid shows as held here (I can raise without new money up to it)
    assert b.bid(aid, 250).status_code == 200
    bud = _insight(client, b, aid)["budget"]
    assert bud["held_here"] == 250 and bud["purse_reserved"] == 250 and bud["purse_available"] == 3750
    assert client.get(f"/v1/market/auctions/{uuid.uuid4()}/insight", headers=auth(b.tok)).status_code == 404


def test_insight_flags_recruitment_risks(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b, other = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    pid = _pid(engine, aid)
    _set(engine, pid, age=22, rating=60, potential=80)
    codes = {r["code"] for r in _insight(client, b, aid)["risks"]}
    assert "age_decline" not in codes and "near_ceiling" not in codes
    assert "thin_market" in codes  # no comparable sales yet
    _set(engine, pid, age=33, rating=75, potential=76)
    risks = {r["code"]: r for r in _insight(client, b, aid)["risks"]}
    assert {"age_decline", "near_ceiling"} <= set(risks)
    assert all(r["severity"] in ("info", "warn") and r["text"] for r in risks.values())
    # priced above the fair-value range once there is one
    for price in (100, 110, 120):
        _sell_comparable(client, engine, mk(), other, pid, price)
    assert b.bid(aid, 400).status_code == 200
    assert other.bid(aid, 300).status_code == 200  # price climbs to about 310, above the 100-120 range
    risks = {r["code"] for r in _insight(client, b, aid)["risks"]}
    assert "above_range" in risks and "thin_market" in risks  # three sales is still low confidence
    # a full squad is a blocking risk
    donor = mk()
    with engine.begin() as c:
        c.execute(text("update players set club_id=:c where id in (select id from players where club_id=:d "
                       "order by id limit 4)"), {"c": b.cid, "d": donor.cid})
    assert "squad_full" in {r["code"] for r in _insight(client, b, aid)["risks"]}


def test_insight_fit_replacement_and_phase_signals(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    """The spec's example: a cheaper accurate death bowler can beat a higher-rated one for this squad."""
    s, b = mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    pid = _pid(engine, aid)
    _set(engine, pid, role="Fast bowler", age=26, rating=75, potential=78, bowling=75, accuracy=90, composure=85)
    with engine.begin() as c:
        mine = c.execute(text("select id from players where club_id=:c and role='Fast bowler' order by id"),
                         {"c": b.cid}).scalars().all()
        for n, q in enumerate(mine):  # my fast bowlers: rated higher, but wild
            c.execute(text("update players set bowling=:v, rating=:v, accuracy=55, composure=60 where id=:q"),
                      {"v": 80 + n, "q": q})
        c.execute(text("update players set accuracy=50 where club_id=:c and role in ('Spinner','All-rounder')"),
                  {"c": b.cid})
    i = _insight(client, b, aid)
    fit = i["fit"]
    assert fit["role"] == "Fast bowler" and fit["owned_in_role"] == len(mine) and fit["template_in_role"] == 5
    assert fit["rank_in_role"] == len(mine) + 1  # lowest rated of my fast bowlers
    rep = i["replacement"]
    assert rep is not None and rep["player_id"] == str(mine[0]) and rep["rating"] == 80
    assert rep["deltas"]["accuracy"] == 35 and rep["deltas"]["bowling"] == -5
    sig = {x["key"]: x for x in i["signals"]}
    death = sig["death_overs"]
    assert death["value"] > death["squad_best"] and death["rank"] == 1  # 75+.35*(90-75)+3 beats 84+.35*(55-84)+3
    assert sig["control"]["value"] == 90 and sig["pressure"]["value"] == 85
    assert all(x["label"] and x["why"] for x in i["signals"])
    # a batter gets batting signals instead
    _set(engine, pid, role="Opener", batting=80, rating=80, pace_handling=70, spin_handling=60, power=75)
    keys = {x["key"] for x in _insight(client, b, aid)["signals"]}
    assert {"vs_pace", "vs_spin", "pressure"} <= keys and "death_overs" not in keys


def test_compare_two_or_three_visible_players(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    aid = _list(client, engine, s, reserve=100)
    listed = _pid(engine, aid)
    roster = client.get("/v1/club/roster", headers=auth(b.tok)).json()["players"]
    mine = [roster[0]["id"], roster[1]["id"]]
    r = client.get(f"/v1/players/compare?ids={listed},{mine[0]},{mine[1]}", headers=auth(b.tok))
    assert r.status_code == 200, r.text
    ps = r.json()["players"]
    assert [p["id"] for p in ps] == [listed, mine[0], mine[1]]
    assert set(ps[0]) >= {"name", "role", "age", "rating", "potential", "batting", "bowling", "accuracy",
                          "composure", "pace_handling", "spin_handling", "power", "fielding", "mine", "auction_id"}
    assert ps[0]["mine"] is False and ps[0]["auction_id"] == aid and ps[1]["mine"] is True
    assert "retire" not in r.text
    # an unlisted player of another club stays private; one id or four ids are rejected
    hidden = client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"][0]["id"]
    assert client.get(f"/v1/players/compare?ids={listed},{hidden}", headers=auth(b.tok)).status_code == 404
    assert client.get(f"/v1/players/compare?ids={listed}", headers=auth(b.tok)).status_code == 422
    four = ",".join([listed, *mine, roster[2]["id"]])
    assert client.get(f"/v1/players/compare?ids={four}", headers=auth(b.tok)).status_code == 422
    assert client.get(f"/v1/players/compare?ids={listed},{listed}", headers=auth(b.tok)).status_code == 422


def test_market_trends_by_role_and_band(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    with engine.begin() as c:  # keep this test's cells clean of other tests' sales
        c.execute(text("update auctions set updated_at=now()-interval '60 days' where status='sold'"))
    like = client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"][0]["id"]
    _set(engine, like, role="Spinner", rating=72)
    for price in (200, 240, 400):  # a fresh seller each time: retyped players would unbalance one seller's squad
        _sell_comparable(client, engine, mk(), b, like, price)
    t = client.get("/v1/market/trends", headers=auth(b.tok))
    assert t.status_code == 200, t.text
    body = t.json()
    assert body["weeks"] == 4 and body["min_sales"] == 3
    cell = [x for x in body["cells"] if x["role"] == "Spinner" and x["band"] == "70-79"]
    assert len(cell) == 1 and cell[0]["sales"] == 3 and cell[0]["median_lakh"] == 240
    assert len(cell[0]["by_week"]) == 4 and cell[0]["by_week"][-1]["sales"] == 3
    # a cell with fewer than three sales shows a count but no price
    _set(engine, like, role="Opener", rating=55)
    _sell_comparable(client, engine, mk(), b, like, 90)
    thin = [x for x in client.get("/v1/market/trends", headers=auth(b.tok)).json()["cells"]
            if x["role"] == "Opener" and x["band"] == "<60"]
    assert thin and thin[0]["sales"] == 1 and thin[0]["median_lakh"] is None


def test_transfer_review_of_my_purchases_and_sales(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b, c3 = mk(), mk(), mk()
    aid = _list(client, engine, s, reserve=300)
    pid = _pid(engine, aid)
    assert b.bid(aid, 300).status_code == 200
    _end(engine, aid)
    assert _settle(engine, aid) == "sold"
    with engine.begin() as c:
        c.execute(text("insert into training_events (player_id, club_id, week, skill, xp_gained, skill_before, "
                       "skill_after) values (:p,:c,99999,'batting',100,60,62)"), {"p": pid, "c": b.cid})
    r = client.get("/v1/me/transfer-review", headers=auth(b.tok))
    assert r.status_code == 200, r.text
    body = r.json()
    item = next(x for x in body["items"] if x["player_id"] == pid)
    assert item["bought_lakh"] == 300 and item["status"] == "in_squad" and item["skill_points_gained"] == 2
    assert item["sold_lakh"] is None and item["net_lakh"] is None and item["rating_now"] >= 1
    assert body["note"]  # honest: match performance per player is not recorded yet
    # sell on to a third club: proceeds after the market fee and the net result
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where id=:p"), {"p": pid})
    r2 = client.post("/v1/market/auctions", headers=auth(b.tok, b.key()),
                     json={"player_id": pid, "reserve_lakh": 500, "duration_hours": 2})
    assert r2.status_code == 201, r2.text
    aid2 = r2.json()["id"]
    assert c3.bid(aid2, 500).status_code == 200
    _end(engine, aid2)
    assert _settle(engine, aid2) == "sold"
    item = next(x for x in client.get("/v1/me/transfer-review", headers=auth(b.tok)).json()["items"]
                if x["player_id"] == pid)
    assert item["status"] == "sold" and item["sold_lakh"] == 500
    assert item["net_lakh"] == 500 - fee_lakh(500) - 300
    # the seller's and the new buyer's reviews are their own
    assert all(x["player_id"] != pid or x["bought_lakh"] == 500
               for x in client.get("/v1/me/transfer-review", headers=auth(c3.tok)).json()["items"])
