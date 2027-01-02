# ruff: noqa: F811, F401
"""Overseas rule (policy overseas-v1, IPL style): club country chosen once, player nationality permanent,
at most 4 overseas in an XI and 8 in a squad, and a domestic Impact Player when the XI has the full quota."""
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.domains.leagues.season_run import play_due
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr, _list, mk
from tests.api.test_live_match import _cmd, flag
from tests.api.test_season_play import _get, _started


def _club(client: TestClient, token, country: str | None = None, key: str = "club-key-0001") -> Any:  # type: ignore[no-untyped-def]
    t = token()
    body: dict[str, Any] = {"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"}
    if country:
        body["country"] = country
    r = client.post("/v1/clubs", json=body, headers=auth(t, key))
    return t, body, r


def _lineup(client: TestClient, t: str) -> dict[str, Any]:
    return client.get("/v1/club/lineup", headers=auth(t)).json()  # type: ignore[no-any-return]


def _set_nats(engine: Engine, cid: str, overseas: list[str], country: str = "IN", foreign: str = "AU") -> None:
    """Test setup: give a club's unassigned players nationalities (overseas = these ids) and a country."""
    with engine.begin() as c:
        c.execute(text("update players set nationality=:f where id = any(cast(:p as uuid[])) and nationality is null"),
                  {"f": foreign, "p": overseas})
        c.execute(text("update players set nationality=:k where club_id=:c and nationality is null"),
                  {"k": country, "c": cid})
        c.execute(text("update clubs set country=:k where id=:c"), {"k": country, "c": cid})


def test_countries_list(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    r = client.get("/v1/countries", headers=auth(t))
    assert r.status_code == 200
    codes = {c["code"]: c["name"] for c in r.json()}
    assert len(codes) == 249 and codes["IN"] == "India" and codes["BR"] == "Brazil"


def test_create_with_country_gives_a_legal_mixed_squad(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t, _, r = _club(client, token, "BR")
    assert r.status_code == 201, r.text
    assert r.json()["country"] == "BR"
    me = client.get("/v1/me", headers=auth(t)).json()
    assert me["club"]["country"] == "BR"
    players = client.get("/v1/club/roster", headers=auth(t)).json()["players"]
    assert all(p["nationality"] and len(p["nationality"]) == 2 for p in players)
    over = {p["id"] for p in players if p["nationality"] != "BR"}
    assert len(over) <= 6  # starter squads stay well inside the 8 cap
    lu = _lineup(client, t)
    assert sum(1 for x in lu["xi"] if x in over) <= 4
    an = client.get("/v1/club/squad/analysis", headers=auth(t)).json()
    assert an["lineup_valid"] is True
    assert an["overseas"]["country"] == "BR" and an["overseas"]["squad"] == len(over)
    assert an["overseas"]["xi_cap"] == 4 and an["overseas"]["squad_cap"] == 8
    assert set(an["overseas"]["ids"]) == over


def test_bad_country_is_refused(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    for bad in ("XX", "in", "IND"):
        _, _, r = _club(client, token, bad)
        assert r.status_code == 422, (bad, r.text)


def test_create_without_country_keeps_old_request_hash(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t, body, r = _club(client, token)
    assert r.status_code == 201 and r.json()["country"] is None
    again = client.post("/v1/clubs", json=body, headers=auth(t, "club-key-0001"))
    assert again.status_code == 201 and again.headers["Idempotent-Replayed"] == "true"
    assert all(p["nationality"] is None for p in client.get("/v1/club/roster", headers=auth(t)).json()["players"])
    an = client.get("/v1/club/squad/analysis", headers=auth(t)).json()
    assert an["overseas"] is None


def test_pick_country_once(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t, _, r = _club(client, token)
    cid = r.json()["id"]
    bad = client.put("/v1/club/country", json={"country": "XX"}, headers=auth(t, "c-key-0000001"))
    assert bad.status_code == 422
    ok = client.put("/v1/club/country", json={"country": "NZ"}, headers=auth(t, "c-key-0000002"))
    assert ok.status_code == 200, ok.text
    assert ok.json()["country"] == "NZ"
    rep = client.put("/v1/club/country", json={"country": "NZ"}, headers=auth(t, "c-key-0000002"))
    assert rep.status_code == 200 and rep.headers["Idempotent-Replayed"] == "true"
    same = client.put("/v1/club/country", json={"country": "NZ"}, headers=auth(t, "c-key-0000003"))
    assert same.status_code == 200
    change = client.put("/v1/club/country", json={"country": "AU"}, headers=auth(t, "c-key-0000004"))
    assert change.status_code == 409
    players = client.get("/v1/club/roster", headers=auth(t)).json()["players"]
    nats = [p["nationality"] for p in players]
    assert all(nats) and nats.count("NZ") >= len(nats) // 2
    # the saved line-up is still legal under the new rule
    an = client.get("/v1/club/squad/analysis", headers=auth(t)).json()
    assert an["overseas"]["country"] == "NZ"
    # both values are permanent in the database, whatever the app does
    with engine.begin() as c, pytest.raises(DBAPIError):
        c.execute(text("update clubs set country='AU' where id=:c"), {"c": cid})
    with engine.begin() as c, pytest.raises(DBAPIError):
        c.execute(text("update players set nationality='ZZ' where club_id=:c"), {"c": cid})
    with engine.begin() as c, pytest.raises(DBAPIError):
        c.execute(text("update players set nationality='IN' where club_id=:c and nationality <> 'IN'"), {"c": cid})


def test_xi_cap_on_saved_lineup(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t, _, r = _club(client, token)
    cid = r.json()["id"]
    lu = _lineup(client, t)
    players = {p["id"]: p for p in client.get("/v1/club/roster", headers=auth(t)).json()["players"]}
    swap_out = next(x for x in lu["xi"] if any(players[b]["role"] == players[x]["role"] for b in lu["bench"]))
    swap_in = next(b for b in lu["bench"] if players[b]["role"] == players[swap_out]["role"])
    _set_nats(engine, cid, [swap_out, *[x for x in lu["xi"] if x != swap_out][:4]])
    lu = _lineup(client, t)
    res = client.put("/v1/club/lineup", headers=auth(t, "lu-key-0000001"),
                     json={"expected_roster_version": lu["roster_version"], "xi": lu["xi"], "bench": lu["bench"]})
    assert res.status_code == 422
    assert "at most 4 overseas" in res.text
    an = client.get("/v1/club/squad/analysis", headers=auth(t)).json()
    assert an["lineup_valid"] is False and an["overseas"]["xi"] == 5
    # swapping one overseas starter for a domestic nominee of the same role makes it legal
    xi = [swap_in if x == swap_out else x for x in lu["xi"]]
    bench = [swap_out if b == swap_in else b for b in lu["bench"]]
    res = client.put("/v1/club/lineup", headers=auth(t, "lu-key-0000002"),
                     json={"expected_roster_version": lu["roster_version"], "xi": xi, "bench": bench})
    assert res.status_code == 200, res.text


def test_squad_cap_on_bids(client: TestClient, token, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    seller = mk()
    buyer_t, _, r = _club(client, token)
    buyer = Mgr(client, buyer_t, r.json()["id"])
    roster = client.get("/v1/club/roster", headers=auth(buyer.tok)).json()["players"]
    _set_nats(engine, buyer.cid, [p["id"] for p in roster[-8:]])  # 8 overseas, all weak (XI unaffected)
    aid = _list(client, engine, seller)
    pid = client.get(f"/v1/market/auctions/{aid}", headers=auth(buyer.tok)).json()["player"]["id"]
    with engine.begin() as c:
        c.execute(text("update players set nationality='ZA' where id=:p"), {"p": pid})
    res = buyer.bid(aid, 200)
    assert res.status_code == 409 and res.json()["code"] == "OVERSEAS_LIMIT", res.text
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(buyer.tok)).json()["player"]["nationality"] == "ZA"
    # a domestic player is fine
    # the starter roster is random, so take the first player from the end whose sale keeps the squad legal
    for p in reversed(client.get("/v1/club/roster", headers=auth(seller.tok)).json()["players"]):
        r2 = client.post("/v1/market/auctions", headers=auth(seller.tok, seller.key()),
                         json={"player_id": p["id"], "reserve_lakh": 100, "duration_hours": 2})
        if r2.status_code != 409:
            break
    assert r2.status_code == 201, r2.text
    pid2 = p["id"]
    aid2 = r2.json()["id"]
    with engine.begin() as c:
        c.execute(text("update players set nationality='IN' where id=:p"), {"p": pid2})
    assert buyer.bid(aid2, 200).status_code == 200


def test_live_impact_must_be_domestic_with_full_quota(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                       flag) -> None:
    sid, ms = _started(client, mk, engine, 4)
    with engine.begin() as c:
        f = c.execute(text("select id, home_club_id h from fixtures where season_id=:s and stage='league' "
                           "order by scheduled_at, id limit 1"), {"s": sid}).one()
    home = next(m for m in ms if str(m.cid) == str(f.h))
    lu = _lineup(client, home.tok)
    domestic_nominee = lu["bench"][-1]
    _set_nats(engine, home.cid, lu["xi"][:4] + lu["bench"][:-1])
    with engine.begin() as c:
        c.execute(text("update fixtures set scheduled_at = now() - interval '1 second' where id=:f"), {"f": f.id})
    play_due(engine)
    fid = str(f.id)
    v = _get(home, f"/v1/fixtures/{fid}/live")
    assert v["status"] == "live"
    assert [p["id"] for p in v["impact"]["bench"]] == [domestic_nominee]
    outgoing = v["impact"]["xi"][-1]["id"]
    res = _cmd(home, fid, {"over_no": 0, "impact": {"incoming": lu["bench"][0], "outgoing": outgoing}})
    assert res.status_code == 422 and "must be domestic" in res.text
    with engine.begin() as c:
        origin = c.execute(text("select origin from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
    assert origin["home"]["overseas"]["cap"] == 4
    assert "overseas" not in origin["away"]  # a club without a country: no rule, nothing stored
