"""Player specialisations (spec section 7) through the API: the same derivation the v7 engine uses, shown on
the profile and in the market, hidden where the attribute sheet is hidden, and honest about match effects."""
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.players import specialisations as spec
from app.engine.v7 import engine as v7
from tests.api.conftest import auth
from tests.api.test_auctions import _list
from tests.api.test_player_profile import _get, _mgr

_COLS = ", ".join(spec.COLUMNS)


def _rows(engine: Engine, where: str, args: dict[str, Any]) -> list[Any]:
    with engine.begin() as c:
        return list(c.execute(text(f"select {_COLS} from players where {where} order by id"), args))


def _flag(engine: Engine, on: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:o where name='engine_v7'"), {"o": on})


def test_labels_cover_every_engine_specialisation() -> None:
    ar = {"batting_all_rounder", "bowling_all_rounder", "pace_bowling_all_rounder", "spin_bowling_all_rounder"}
    assert set(spec.LABELS) == set(v7.BAT_EFFECTS) | set(v7.BOWL_EFFECTS) | ar
    assert all(label and effect for _, label, effect in spec.LABELS.values())


def test_engine_bowling_type_rule_matches_the_stored_column(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    # the match snapshot carries no bowling type, so v7 re-derives it from the id: it must equal the column
    me = _mgr(client, token)
    rows = _rows(engine, "club_id=:c", {"c": me.cid}) + _rows(engine, "club_id is null", {})[:200]
    assert rows
    for r in rows:
        assert v7.bowl_style({"id": str(r.id), "role": r.role}) == r.bowl_style, (r.role, r.bowl_style)


def test_own_profile_shows_specialisations_and_an_honest_note(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    me = _mgr(client, token)
    rows = {str(r.id): r for r in _rows(engine, "club_id=:c", {"c": me.cid})}
    labelled = 0
    for pid, r in rows.items():
        b = _get(client, me, pid)
        assert [s["code"] for s in b["specialisations"]] == spec.codes(r)
        assert all(s["label"] and s["effect"] and s["group"] in ("batting", "bowling", "all_rounder")
                   for s in b["specialisations"])
        assert b["batting_hand"] == ("Left" if _hand(engine, pid) == "left" else "Right")
        labelled += bool(b["specialisations"])
    assert labelled >= 1
    # most players carry a label; measured on the squad plus 200 free agents, because one random 18-man squad
    # falls under 80% about 1.5% of the time (about 94% are labelled overall)
    sample = list(rows.values()) + _rows(engine, "club_id is null", {})[:200]
    assert sum(bool(spec.codes(r)) for r in sample) >= len(sample) * 0.8
    pid = next(iter(rows))
    assert _get(client, me, pid)["specialisation_note"] == spec.NOTE_OFF  # engine_v7 is off by default
    _flag(engine, True)
    try:
        assert _get(client, me, pid)["specialisation_note"] == spec.NOTE_ON
    finally:
        _flag(engine, False)


def _hand(engine: Engine, pid: str) -> str:
    with engine.begin() as c:
        return c.execute(text("select bat_hand from players where id=:p"), {"p": pid}).scalar_one()  # type: ignore[no-any-return]


def test_other_clubs_specialisations_stay_hidden_until_listed(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    me, other = _mgr(client, token), _mgr(client, token)
    pid = client.get("/v1/club/roster", headers=auth(other.tok)).json()["players"][-1]["id"]
    assert _get(client, me, pid)["specialisations"] is None
    aid = _list(client, engine, other)
    assert _get(client, me, pid)["specialisations"] is not None
    lot = client.get(f"/v1/market/auctions/{aid}", headers=auth(me.tok)).json()
    (r,) = _rows(engine, "id=:p", {"p": pid})
    assert lot["player"]["specialisations"] == spec.codes(r)
