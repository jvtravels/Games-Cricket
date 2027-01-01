"""Addressed league invitations: a member asks a friend into a recruiting season; the friend sees it
on Home and in Leagues, and accepts (joins, even a private season) or declines."""
from typing import Any

from sqlalchemy import Engine, text

from tests.api.test_friends import F, flag, mk  # noqa: F401  (fixtures)

LEAGUE = {"visibility": "private", "capacity": 4, "timezone": "Asia/Kolkata", "start_minute": 1200}


def _friends(a: F, b: F) -> None:
    assert a.post("/friends/requests", {"club_name": b.name}).status_code == 200
    assert b.post(f"/friends/{a.cid}/accept").status_code == 200


def _league(a: F, **kw: Any) -> str:
    r = a.post("/leagues", {"name": "Invite Cup", **LEAGUE, **kw})
    assert r.status_code == 201, r.text
    return str(r.json()["id"])


def test_invite_accept_joins_private_season(mk, flag) -> None:  # type: ignore[no-untyped-def] # noqa: F811
    flag(True)
    a, b = mk(), mk()
    _friends(a, b)
    sid = _league(a)
    r = a.post(f"/seasons/{sid}/invites/send", {"club_id": b.cid})
    assert r.status_code == 200, r.text
    inv = b.get("/league-invites").json()["items"]
    assert len(inv) == 1 and inv[0]["league_name"] == "Invite Cup" and inv[0]["from_name"] == a.name
    assert inv[0]["seats_left"] == 3
    desk = b.get("/home/desk").json()
    att = next(x for x in desk["attention"] if x["key"] == "league_invite")
    assert att["route"] == "leagues" and att["count"] == 1
    ok = b.post(f"/league-invites/{inv[0]['id']}/accept")
    assert ok.status_code == 200 and ok.json()["i_am_member"] is True
    assert b.get("/league-invites").json()["items"] == []
    assert all(x["key"] != "league_invite" for x in b.get("/home/desk").json()["attention"])
    # answered once only
    assert b.post(f"/league-invites/{inv[0]['id']}/accept").status_code == 404


def test_decline_and_rules(mk, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def] # noqa: F811
    flag(True)
    a, b, stranger = mk(), mk(), mk()
    _friends(a, b)
    sid = _league(a)
    # only friends can be invited, only by members, never twice, never yourself
    assert a.post(f"/seasons/{sid}/invites/send", {"club_id": stranger.cid}).status_code == 403
    assert stranger.post(f"/seasons/{sid}/invites/send", {"club_id": b.cid}).status_code == 404
    assert a.post(f"/seasons/{sid}/invites/send", {"club_id": a.cid}).status_code == 422
    assert a.post(f"/seasons/{sid}/invites/send", {"club_id": b.cid}).status_code == 200
    assert a.post(f"/seasons/{sid}/invites/send", {"club_id": b.cid}).status_code == 409
    iid = b.get("/league-invites").json()["items"][0]["id"]
    assert a.post(f"/league-invites/{iid}/decline").status_code == 404  # not yours to answer
    assert b.post(f"/league-invites/{iid}/decline").status_code == 200
    assert b.get("/league-invites").json()["items"] == []
    # a declined invite can be sent again later
    assert a.post(f"/seasons/{sid}/invites/send", {"club_id": b.cid}).status_code == 200
    with engine.begin() as c:
        assert c.execute(text("select count(*) from league_invites where season_id=:s"),
                         {"s": sid}).scalar_one() == 1


def test_stale_invites_are_hidden(mk, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def] # noqa: F811
    flag(True)
    a, b = mk(), mk()
    _friends(a, b)
    sid = _league(a)
    assert a.post(f"/seasons/{sid}/invites/send", {"club_id": b.cid}).status_code == 200
    with engine.begin() as c:
        c.execute(text("update seasons set status='cancelled', cancel_reason='empty' where id=:s"), {"s": sid})
    assert b.get("/league-invites").json()["items"] == []
    assert all(x["key"] != "league_invite" for x in b.get("/home/desk").json()["attention"])


def test_off_with_friends_flag(mk) -> None:  # type: ignore[no-untyped-def] # noqa: F811
    a = mk()
    assert a.get("/league-invites").status_code == 404
    assert all(x["key"] != "league_invite" for x in a.get("/home/desk").json()["attention"])
