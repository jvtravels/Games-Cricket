"""Detailed player profile: identity, franchise, roles, grouped attributes; private data stays private."""
import json
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth
from tests.api.test_auctions import Mgr, _list


def _mgr(client: TestClient, token) -> Mgr:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Prof {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return Mgr(client, t, r.json()["id"])


def _get(client: TestClient, m: Mgr, pid: str) -> dict:  # type: ignore[type-arg]
    r = client.get(f"/v1/players/{pid}/profile", headers=auth(m.tok))
    assert r.status_code == 200, r.text
    return r.json()  # type: ignore[no-any-return]


def test_own_player_profile_is_full(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    me = _mgr(client, token)
    pl = client.get("/v1/club/roster", headers=auth(me.tok)).json()["players"][0]
    b = _get(client, me, pl["id"])
    assert b["id"] == pl["id"] and b["name"] == pl["name"] and b["rating"] == pl["rating"]
    assert b["mine"] is True and b["full"] is True and b["potential"] == pl["potential"] and b["stage"]
    assert b["franchise"]["kind"] == "club" and b["franchise"]["club_id"] == me.cid
    assert b["batting_hand"] in ("Right", "Left") and b["region"] and b["identity_note"]
    vals = {a["key"]: a["value"] for g in b["groups"] for a in g["attributes"]}
    assert set(vals) == {"batting", "bowling", "fielding", "pace_handling", "spin_handling", "power", "accuracy",
                         "composure"}
    assert all(vals[k] == pl[k] for k in vals)
    assert all(a["effect"] for g in b["groups"] for a in g["attributes"])
    assert b["training"] is not None and b["training"]["sessions"] == 0 and b["tradable"] == pl["tradable"]
    raw = json.dumps(b).lower()
    assert "retire_age" not in raw and "form" not in {a["key"] for g in b["groups"] for a in g["attributes"]}
    assert _get(client, me, pl["id"]) == b  # identity is stable
    assert client.get(f"/v1/players/{uuid.uuid4()}/profile", headers=auth(me.tok)).status_code == 404


def test_identity_is_consistent_with_role(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    me = _mgr(client, token)
    for pl in client.get("/v1/club/roster", headers=auth(me.tok)).json()["players"]:
        b = _get(client, me, pl["id"])
        pace = {"Right-arm fast", "Left-arm fast", "Right-arm medium"}
        spin = {"Off-spin", "Leg-spin", "Left-arm orthodox spin", "Left-arm wrist spin"}
        if pl["role"] == "Fast bowler":
            assert b["bowling_style"] in pace
        elif pl["role"] == "Spinner":
            assert b["bowling_style"] in spin
        elif pl["role"] == "All-rounder":
            assert b["bowling_style"] in pace | spin
        else:
            assert b["bowling_style"] is None
        if pl["role"] not in ("Fast bowler", "Spinner", "All-rounder") and pl["bowling"] >= 55:
            assert b["secondary_role"] == "Part-time bowler"


def test_other_clubs_player_hides_potential_and_attributes_until_listed(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    me, other = _mgr(client, token), _mgr(client, token)
    pid = client.get("/v1/club/roster", headers=auth(other.tok)).json()["players"][-1]["id"]
    b = _get(client, me, pid)
    assert b["mine"] is False and b["full"] is False and b["potential"] is None and b["stage"] is None
    assert b["tradable"] is None and b["training"] is None
    assert all(a["value"] is None for g in b["groups"] for a in g["attributes"])
    assert b["franchise"] == {"kind": "club", "club_id": other.cid, "name": b["franchise"]["name"]}
    aid = _list(client, engine, other)  # lists the last roster player
    b2 = _get(client, me, pid)
    assert b2["full"] is True and b2["auction_id"] == aid and b2["potential"] is not None
    with engine.begin() as c:
        c.execute(text("update players set status='retired', club_id=null where id=:p"), {"p": pid})
        c.execute(text("update auctions set status='cancelled' where id=:a"), {"a": aid})
    assert _get(client, me, pid)["franchise"] == {"kind": "retired", "club_id": None, "name": "Retired"}
