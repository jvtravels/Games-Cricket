"""Public club profile (CL-03, CL-04, CL-05): record, trophies, form and top players, never money or account data."""
import json
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth


def _club(client: TestClient, token) -> tuple[str, str, str]:  # type: ignore[no-untyped-def]
    t = token()
    name = f"Pub {uuid.uuid4().int % 10**12:012d}"
    r = client.post("/v1/clubs", json={"name": name, "city": "Pune"}, headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return t, r.json()["id"], name


def test_public_profile_shows_identity_and_no_private_data(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    me, my_id, _ = _club(client, token)
    _, other_id, other_name = _club(client, token)
    r = client.get(f"/v1/clubs/{other_id}/public", headers=auth(me))
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["id"] == other_id and b["name"] == other_name and b["city"] == "Pune"
    assert b["badge"]["name"] == other_name and b["badge"]["crest"]
    assert b["record"] == {"played": 0, "wins": 0, "ties": 0, "titles": 0, "runner_ups": 0, "win_pct": None}
    assert b["trophies"] == [] and b["recent"] == []
    assert 1 <= len(b["top_players"]) <= 5
    assert set(b["top_players"][0]) == {"id", "name", "role", "age", "rating"}
    assert b["head_to_head"]["played"] == 0
    assert b["is_me"] is False
    raw = json.dumps(b).lower()
    for secret in ("purse", "coins", "balance", "account", "email", "lakh", "retire", "potential"):
        assert secret not in raw, secret
    own = client.get(f"/v1/clubs/{my_id}/public", headers=auth(me)).json()
    assert own["is_me"] is True and own["head_to_head"] is None


def test_public_profile_hides_unknown_platform_and_deleted_clubs(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    me, _, _ = _club(client, token)
    _, gone_id, _ = _club(client, token)
    assert client.get(f"/v1/clubs/{uuid.uuid4()}/public", headers=auth(me)).status_code == 404
    with engine.begin() as c:
        plat = c.execute(text("select id from clubs where is_platform limit 1")).scalar()
        c.execute(text("update accounts set status='suspended' where id=(select account_id from clubs where id=:c)"),
                  {"c": gone_id})
    if plat is not None:
        assert client.get(f"/v1/clubs/{plat}/public", headers=auth(me)).status_code == 404
    assert client.get(f"/v1/clubs/{gone_id}/public", headers=auth(me)).status_code == 404


def test_public_profile_counts_results_trophies_and_form(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.domains.leagues.schedule import start_due
    from tests.api.test_auctions import Mgr
    from tests.api.test_leagues import _create, _post

    clubs = [_club(client, token) for _ in range(4)]
    ms = [Mgr(client, t, cid) for t, cid, _ in clubs]
    sid = _create(ms[0], cap=4).json()["id"]
    for m in ms[1:]:
        assert _post(m, f"/v1/seasons/{sid}/join").status_code == 200
    with engine.begin() as c:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s"), {"s": sid})
    assert start_due(engine) >= 1
    assert client.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(clubs[0][0], uuid.uuid4().hex)).status_code == 200
    with engine.connect() as c:
        champ = c.execute(text("select champion_club_id from seasons where id=:s"), {"s": sid}).scalar()
    viewer = clubs[1][0]
    total_played = 0
    for _, cid, _ in clubs:
        b = client.get(f"/v1/clubs/{cid}/public", headers=auth(viewer)).json()
        rec = b["record"]
        total_played += rec["played"]
        assert rec["played"] >= 1 and 0 <= rec["wins"] + rec["ties"] <= rec["played"]
        assert rec["win_pct"] == round(100 * rec["wins"] / rec["played"])
        assert 1 <= len(b["recent"]) <= 5
        assert all(x["opponent_name"] and x["won"] in (True, False, None) for x in b["recent"])
        ats = [x["at"] for x in b["recent"]]
        assert ats == sorted(ats, reverse=True)
        if cid == str(champ):
            assert rec["titles"] == 1
            assert b["trophies"][0]["kind"] == "champion" and b["trophies"][0]["season_number"] == 1
            assert b["trophies"][0]["league_name"]
    assert total_played >= 4
    assert champ is not None, "fast-forward should finish the season"
