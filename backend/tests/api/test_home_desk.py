"""Home desk: next match with preparation status, prioritised attention items that each point at the screen
that fixes them, club overview, a timeline of real club events and explained, optional recommendations.
Everything is derived on the server from stored records."""
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth


def _mk(client: TestClient, t: str) -> str:
    r = client.post("/v1/clubs", json={"name": f"Desk {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201, r.text
    return str(client.get("/v1/me", headers=auth(t)).json()["club"]["id"])


def _desk(client: TestClient, t: str) -> dict:  # type: ignore[type-arg]
    r = client.get("/v1/home/desk", headers=auth(t))
    assert r.status_code == 200, r.text
    return r.json()  # type: ignore[no-any-return]


def test_new_club_desk(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(); _mk(client, t)
    d = _desk(client, t)
    assert d["next_match"] is None and d["last_result"] is None
    o = d["overview"]
    assert o["squad_size"] == 18 and o["max_squad"] == 22 and o["purse_available"] > 0
    assert o["coins"] >= 0 and o["form"] == [] and o["active_competitions"] == 0 and o["reputation_tier"]
    keys = [a["key"] for a in d["attention"]]
    assert "training" in keys and "xi_incomplete" not in keys and "no_keeper" not in keys
    for a in d["attention"]:
        assert a["route"] and a["action_label"] and a["reason"] and a["priority"] in (1, 2, 3)
    assert [a["priority"] for a in d["attention"]] == sorted(a["priority"] for a in d["attention"])
    assert d["quick_actions"] and all(q["route"] for q in d["quick_actions"])


def test_broken_xi_is_top_priority(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token(); cid = _mk(client, t)
    with engine.begin() as c:
        c.execute(text("delete from lineup_members where club_id=:c and player_id in (select p.id from players p "
                       "where p.club_id=:c and p.role='Wicketkeeper')"), {"c": cid})
    d = _desk(client, t)
    top = d["attention"][0]
    assert top["priority"] == 1 and top["route"] == "s18"
    keys = {a["key"] for a in d["attention"]}
    assert "no_keeper" in keys and "xi_incomplete" in keys


def test_training_shows_in_activity_and_attention_count_drops(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(); _mk(client, t)
    before = next(a for a in _desk(client, t)["attention"] if a["key"] == "training")["count"]
    pid = client.get("/v1/club/roster", headers=auth(t)).json()["players"][0]["id"]
    st = client.get(f"/v1/players/{pid}/training", headers=auth(t)).json()
    skill = next(s["skill"] for s in st["skills"] if not s["at_potential"])
    assert client.post(f"/v1/players/{pid}/train", json={"skill": skill},
                       headers=auth(t, uuid.uuid4().hex)).status_code == 200
    d = _desk(client, t)
    after = next((a["count"] for a in d["attention"] if a["key"] == "training"), 0)
    assert after == before - 1
    assert d["activity"][0]["kind"] == "training" and d["activity"][0]["at"]
    assert d["activity"][0]["player_id"] == pid and d["activity"][0]["route"] == "s16"


def test_recommendation_explains_its_reasoning(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    t = token(); cid = _mk(client, t)
    with engine.begin() as c:
        c.execute(text("update players set role='Fast bowler' where club_id=:c and role='Spinner'"), {"c": cid})
        c.execute(text("update players set role='Spinner' where id=(select id from players where club_id=:c "
                       "and role='Fast bowler' order by id limit 1)"), {"c": cid})
    recs = {r["key"]: r for r in _desk(client, t)["recommendations"]}
    assert "spin" in recs
    assert "1 specialist spinner" in recs["spin"]["reason"] and recs["spin"]["route"] == "market"


def test_desk_hides_private_values(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(); _mk(client, t)
    body = client.get("/v1/home/desk", headers=auth(t)).text
    for secret in ("retire_age", "max_lakh", "seed", "email", "potential"):
        assert secret not in body


def test_guest_can_read_the_desk(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token(is_anonymous=True); _mk(client, t)
    assert _desk(client, t)["overview"]["squad_size"] == 18


def test_next_match_then_result_form_activity_and_trophy(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.leagues.schedule import start_due
    from tests.api.test_auctions import Mgr
    from tests.api.test_leagues import _create, _post

    ms = []
    for _ in range(4):
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Desk {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        ms.append(Mgr(client, t, r.json()["id"]))
    sid = _create(ms[0], cap=4).json()["id"]
    for m in ms[1:]:
        assert _post(m, f"/v1/seasons/{sid}/join").status_code == 200
    with engine.begin() as c:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s"), {"s": sid})
    assert start_due(engine) >= 1
    d = _desk(client, ms[1].tok)
    n = d["next_match"]
    assert n is not None and n["opponent_name"] and 2 <= len(n["opponent_abbr"]) <= 3
    assert n["opponent_badge"]["name"] == n["opponent_name"] and n["opponent_badge"]["crest"] == "shield"
    assert n["prep"]["xi_ok"] and n["prep"]["tactics_saved"] is False and n["prep"]["ready"] is False
    assert d["overview"]["active_competitions"] == 1
    assert n["season_id"] == sid
    league = next(a for a in d["activity"] if a["kind"] == "league")
    assert league["route"] == f"s25?s={sid}"
    assert client.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(ms[0].tok)).status_code == 200
    for m in ms:
        d = _desk(client, m.tok)
        assert d["last_result"] is not None and d["last_result"]["outcome"] in ("won", "lost", "tie", "no_contest")
        assert 1 <= len(d["overview"]["form"]) <= 5 and set(d["overview"]["form"]) <= {"W", "L", "T"}
        lr = d["last_result"]
        assert lr["season_id"] == sid
        played = next(a for a in d["activity"] if a["kind"] == "match")
        assert played["route"].startswith("s37?f=") and played["route"].endswith(f"&s={sid}")
        assert lr["fixture_id"] in next(a["route"] for a in d["activity"] if a["kind"] == "match")
        assert d["next_match"] is None and d["overview"]["active_competitions"] == 0
    trophies = [a for m in ms for a in _desk(client, m.tok)["activity"] if a["kind"] == "trophy"]
    assert len(trophies) == 1 and trophies[0]["route"] == f"s38?s={sid}"


def test_trade_shows_both_sides_in_activity(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from tests.api.test_auctions import Mgr
    from tests.api.test_trades import _offer, _post, _squad, _unlock
    ms = []
    for _ in range(2):
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        ms.append(Mgr(client, t, r.json()["id"]))
    a, b = ms
    _unlock(engine, a, b)
    sa, sb = _squad(client, a), _squad(client, b)
    oid = _offer(a, b, [sa[-1]["id"]], [sb[-1]["id"]]).json()["id"]
    assert _post(b, f"/v1/trades/{oid}/accept").status_code == 200
    for m, gone, came in ((a, sa[-1]["name"], sb[-1]["name"]), (b, sb[-1]["name"], sa[-1]["name"])):
        act = client.get("/v1/home/desk", headers=auth(m.tok)).json()["activity"]
        sold = next(x for x in act if x["kind"] == "sold" and gone in x["detail"])
        got = next(x for x in act if x["kind"] == "acquired" and came in x["detail"])
        assert sold["player_id"] is None and sold["route"] is None  # no longer ours: nothing to open
        assert got["player_id"] and got["route"] == "s16"


def test_badge_reflects_chosen_identity(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    t = token()
    _mk(client, t)
    assert _desk(client, t)["badge"]["crest"] == "shield"
    r = client.put("/v1/club/identity", json={"crest": "bolt", "kit_primary": "maroon", "kit_pattern": "hoops"},
                   headers=auth(t, "ident-key-0001"))
    assert r.status_code == 200, r.text
    b = _desk(client, t)["badge"]
    assert (b["crest"], b["kit_primary"], b["kit_secondary"], b["kit_pattern"]) == ("bolt", "maroon", "amber", "hoops")


def test_watched_auction_ending_soon_is_an_alert(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from tests.api.test_auctions import Mgr, _list
    ms = []
    for _ in range(2):
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Watch {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        ms.append(Mgr(client, t, r.json()["id"]))
    seller, me = ms
    aid = _list(client, engine, seller)
    assert client.put(f"/v1/market/auctions/{aid}/watch", json={"ending_alert": True},
                      headers=auth(me.tok, me.key())).status_code == 200
    keys = {a["key"] for a in _desk(client, me.tok)["attention"]}
    assert "watch_ending" not in keys  # two hours left: not yet
    with engine.begin() as c:
        c.execute(text("update auctions set end_at = now() + interval '20 minutes', "
                       "original_end_at = now() + interval '20 minutes' where id=:a"), {"a": aid})
    w = next(a for a in _desk(client, me.tok)["attention"] if a["key"] == "watch_ending")
    assert w["count"] == 1 and w["route"] == f"bid?l={aid}" and w["priority"] == 2
    # muted watch, or one I already lead, does not raise this alert (leading has its own)
    assert client.put(f"/v1/market/auctions/{aid}/watch", json={"ending_alert": False},
                      headers=auth(me.tok, me.key())).status_code == 200
    assert "watch_ending" not in {a["key"] for a in _desk(client, me.tok)["attention"]}
    assert client.put(f"/v1/market/auctions/{aid}/watch", json={"ending_alert": True},
                      headers=auth(me.tok, me.key())).status_code == 200
    assert me.bid(aid, 200).status_code == 200
    keys = {a["key"] for a in _desk(client, me.tok)["attention"]}
    assert "watch_ending" not in keys and "auction_ending" in keys

