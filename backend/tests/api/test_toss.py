# ruff: noqa: F811, F401
"""Toss window: only the toss winner chooses bat or field, once, before the first over; the opponent cannot see
the choice until play starts; no choice keeps the frozen V3 automatic preference."""
import uuid
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.match import live
from tests.api.conftest import auth
from tests.api.test_live_match import _due, _go_live, flag
from tests.api.test_season_play import _get, mk


def _toss(m: Any, fid: str, choice: str) -> Any:
    return m.c.post(f"/v1/fixtures/{fid}/toss", json={"choice": choice}, headers=auth(m.tok, uuid.uuid4().hex))


def _winner_loser(h: Any, a: Any, fid: str) -> tuple[Any, Any]:
    v = _get(h, f"/v1/fixtures/{fid}/live")
    return (h, a) if v["toss"]["can_choose"] else (a, h)


def test_only_the_winner_chooses_once_and_the_loser_cannot_see_it(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, _, _ = _go_live(client, mk, engine)
    w, l = _winner_loser(h, a, fid)
    wv = _get(w, f"/v1/fixtures/{fid}/live")
    assert wv["toss"]["choice"] is None and wv["toss"]["pitch"] in ("balanced", "pace", "spin")
    assert _toss(l, fid, "bat").status_code == 403
    assert _toss(w, fid, "sideways").status_code == 422
    assert _toss(w, fid, "field").status_code == 200
    assert _get(w, f"/v1/fixtures/{fid}/live")["my_side"] == "bowl"   # chose to field, so bowls first
    assert _get(l, f"/v1/fixtures/{fid}/live")["my_side"] == "bat"
    assert _get(w, f"/v1/fixtures/{fid}/live")["toss"]["choice"] == "field"
    assert _get(l, f"/v1/fixtures/{fid}/live")["toss"]["choice"] is None   # hidden until play starts
    assert _toss(w, fid, "bat").status_code == 409                          # final
    _due(engine, fid)
    live.live_due(engine)
    assert _get(l, f"/v1/fixtures/{fid}/live")["toss"]["choice"] == "field"  # public once play starts


def test_late_toss_is_refused_and_the_automatic_preference_stands(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, _, _ = _go_live(client, mk, engine)
    w, _l = _winner_loser(h, a, fid)
    before = _get(w, f"/v1/fixtures/{fid}/live")["my_side"]
    _due(engine, fid)
    assert _toss(w, fid, "bat" if before == "bowl" else "field").status_code == 409
    assert _get(w, f"/v1/fixtures/{fid}/live")["my_side"] == before
    with engine.begin() as c:
        assert c.execute(text("select count(*) from match_tosses where fixture_id=:f"), {"f": fid}).scalar_one() == 0


def test_outsider_cannot_toss(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, _h, _a, out1, _ = _go_live(client, mk, engine)
    assert _toss(out1, fid, "bat").status_code == 404


def test_an_unresolvable_engine_state_ends_as_no_contest_not_a_stuck_match(client: TestClient, mk, engine: Engine, flag, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    fid, _h, _a, _, _ = _go_live(client, mk, engine)
    real = live._apply

    def broken(s: dict, step: dict, version: str = "v3") -> None:  # type: ignore[type-arg]
        real(s, step, version)
        s["phase"] = "needs_replay"

    monkeypatch.setattr(live, "_apply", broken)
    _due(engine, fid)
    live.live_due(engine)
    with engine.begin() as c:
        assert c.execute(text("select status from fixtures where id=:f"), {"f": fid}).scalar_one() == "no_contest"
        assert c.execute(text("select status from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one() == "complete"
        assert c.execute(text("select count(*) from fixture_clubs where fixture_id=:f and live"), {"f": fid}).scalar_one() == 0
