"""Batting hand and bowling type (spec 4.4 "when enabled"): every player has them, they are permanent,
they follow the role, the market shows them, and search filters by them. Display and search only."""
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.domains.market.discovery import PACE_STYLES, SPIN_STYLES
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr
from tests.api.test_market_discovery import _ids, _search, mk  # noqa: F401  (mk is a fixture)


def _list(client: TestClient, engine: Engine, s: Mgr, pid: str) -> str:
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null, age=47, rating=5 where id=:p"), {"p": pid})
    r = client.post("/v1/market/auctions", headers=auth(s.tok, s.key()),
                    json={"player_id": pid, "reserve_lakh": 100, "duration_hours": 2})
    assert r.status_code == 201, r.text
    return r.json()["id"]  # type: ignore[no-any-return]


def _squad(engine: Engine, cid: str) -> list[Any]:
    with engine.begin() as c:
        return list(c.execute(text("select id::text as id, role, bat_hand, bowl_style from players "
                                   "where club_id=:c order by id"), {"c": cid}))


def test_every_player_has_a_hand_and_a_role_fitting_bowling_type(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]  # noqa: F811
    squad = _squad(engine, mk().cid)
    assert squad
    for p in squad:
        assert p.bat_hand in ("left", "right")
        if p.role == "Fast bowler":
            assert p.bowl_style in PACE_STYLES
        elif p.role == "Spinner":
            assert p.bowl_style in SPIN_STYLES
        elif p.role == "All-rounder":
            assert p.bowl_style in PACE_STYLES + SPIN_STYLES
        else:
            assert p.bowl_style is None  # specialist batters and keepers do not bowl regularly


def test_hand_and_type_are_permanent(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]  # noqa: F811
    p = _squad(engine, mk().cid)[0]
    # generated columns cannot be written, by the API or anyone else
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update players set bat_hand='left' where id=:p"), {"p": p.id})
    with engine.begin() as c:  # other edits (training, ageing) leave them unchanged
        c.execute(text("update players set batting=batting, age=age where id=:p"), {"p": p.id})
        again = c.execute(text("select bat_hand, bowl_style from players where id=:p"), {"p": p.id}).one()
    assert (again.bat_hand, again.bowl_style) == (p.bat_hand, p.bowl_style)


def test_market_shows_and_filters_by_hand_and_bowling_type(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]  # noqa: F811
    # one lot per seller: selling three from one squad would leave it unbalanced
    b, s1, s2, s3 = mk(), mk(), mk(), mk()
    pacer = next(p for p in _squad(engine, s1.cid) if p.bowl_style in PACE_STYLES)
    spinner = next(p for p in _squad(engine, s2.cid) if p.bowl_style in SPIN_STYLES)
    batter = next(p for p in _squad(engine, s3.cid) if p.bowl_style is None)
    lots = {p.id: _list(client, engine, s, p.id) for s, p in ((s1, pacer), (s2, spinner), (s3, batter))}
    # age 47 and rating 5 are unique to this test, so other tests' open lots never mix in
    only = {"age_min": 47, "age_max": 47, "rating_max": 5, "limit": 50}

    shown = {i["id"]: i["player"] for i in _search(b, **only).json()["items"]}
    for p in (pacer, spinner, batter):
        assert shown[lots[p.id]]["bat_hand"] == p.bat_hand
        assert shown[lots[p.id]]["bowl_style"] == p.bowl_style
    detail = client.get(f"/v1/market/auctions/{lots[spinner.id]}", headers=auth(b.tok)).json()
    assert detail["player"]["bowl_style"] == spinner.bowl_style

    mine = set(lots.values())
    assert set(_ids(_search(b, bowl_style="pace", **only))) & mine == {lots[pacer.id]}
    assert set(_ids(_search(b, bowl_style="spin", **only))) & mine == {lots[spinner.id]}
    assert set(_ids(_search(b, bowl_style=spinner.bowl_style, **only))) & mine == {lots[spinner.id]}
    for hand in ("left", "right"):
        want = {lots[p.id] for p in (pacer, spinner, batter) if p.bat_hand == hand}
        assert set(_ids(_search(b, bat_hand=hand, **only))) & mine == want
    assert _search(b, bat_hand="both").status_code == 422
    assert _search(b, bowl_style="googly").status_code == 422

    saved = b.c.post("/v1/me/saved-searches", headers=auth(b.tok, "save-style-0001"),
                     json={"name": "Left-arm spin", "criteria": {"bowl_style": "spin", "bat_hand": "left"}})
    assert saved.status_code == 201, saved.text
    assert saved.json()["criteria"]["bowl_style"] == "spin"
