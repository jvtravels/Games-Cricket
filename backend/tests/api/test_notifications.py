"""Notifications: grouping, preferences, match results and fixture reminders (policy notify-v1)."""
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.leagues.reminders import notify_soon
from app.workers.queue import outbox_add
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr
from tests.api.test_season_play import _started


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _inbox(m: Mgr) -> Any:
    return m.c.get("/v1/inbox", headers=auth(m.tok)).json()


def test_groups_and_categories(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    with engine.begin() as c:
        for k in ("bid.outbid", "auction.won", "trade.offered", "season.completed"):
            outbox_add(c, topic=f"club:{m.cid}", kind=k, resource_id="x", payload={"auction_id": "x"})
    by = {i["kind"]: i for i in _inbox(m)["items"]}
    assert by["bid.outbid"]["group"] == "needs_you" and by["trade.offered"]["group"] == "needs_you"
    assert by["auction.won"]["group"] == "news" and by["season.completed"]["group"] == "news"


def test_preferences_defaults_patch_and_filter(mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    m = mk()
    p = m.c.get("/v1/inbox/preferences", headers=auth(m.tok)).json()
    assert p == {"match_reminder": False, "match_result": True, "support_reply": True, "social": True, "lineup": True}
    with engine.begin() as c:
        outbox_add(c, topic=f"club:{m.cid}", kind="friend.requested", resource_id="x", payload={})
        outbox_add(c, topic=f"club:{m.cid}", kind="auction.won", resource_id="x", payload={})
    assert _inbox(m)["unread"] == 2
    r = m.c.put("/v1/inbox/preferences", json={"social": False}, headers=auth(m.tok, m.key()))
    assert r.status_code == 200 and r.json()["social"] is False and r.json()["lineup"] is True
    after = _inbox(m)
    assert after["unread"] == 1 and [i["kind"] for i in after["items"]] == ["auction.won"]
    assert m.c.put("/v1/inbox/preferences", json={"nonsense": True}, headers=auth(m.tok, m.key())).status_code == 422
    other = mk()  # preferences belong to one club
    assert other.c.get("/v1/inbox/preferences", headers=auth(other.tok)).json()["social"] is True


def test_match_results_reach_both_clubs_without_scores(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    assert ms[0].c.post(f"/v1/dev/seasons/{sid}/fast-forward", headers=auth(ms[0].tok)).status_code == 200
    with engine.connect() as c:
        played = c.execute(text("select count(*) from fixtures where season_id=:s and status='completed'"),
                           {"s": sid}).scalar_one()
        sent = c.execute(text("select count(*) from outbox where kind='match.result' and payload->>'season_id'=:s"),
                         {"s": sid}).scalar_one()
    assert sent == 2 * played
    items = [i for i in _inbox(ms[0])["items"] if i["kind"] == "match.result"]
    assert items and all(i["data"]["result"] in ("won", "lost", "tied") for i in items)
    assert all(set(i["data"]) <= {"fixture_id", "result", "season_id"} for i in items)
    assert {i["title"] for i in items} <= {"You won", "You lost", "Match tied"}


def test_fixture_reminder_is_opt_in_and_sent_once(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    with engine.begin() as c:
        fx = c.execute(text("select id, home_club_id, away_club_id from fixtures where season_id=:s "
                            "order by scheduled_at, id limit 1"), {"s": sid}).one()
        c.execute(text("update fixtures set scheduled_at = now() + interval '30 minutes' where id=:f"), {"f": fx.id})
        c.execute(text("update fixture_clubs set slot_start = date_bin('30 minutes', now() + interval '30 minutes', timestamptz '2000-01-01 00:00+00') where fixture_id=:f"),
                  {"f": fx.id})
    home = next(m for m in ms if m.cid == str(fx.home_club_id))
    away = next(m for m in ms if m.cid == str(fx.away_club_id))
    assert home.c.put("/v1/inbox/preferences", json={"match_reminder": True}, headers=auth(home.tok, home.key())).status_code == 200
    assert notify_soon(engine) >= 1
    assert notify_soon(engine) == 0  # marker set: never sent twice
    assert [i["kind"] for i in _inbox(home)["items"] if i["kind"] == "fixture.reminder"] == ["fixture.reminder"]
    assert not [i for i in _inbox(away)["items"] if i["kind"] == "fixture.reminder"]  # did not opt in
    r = next(i for i in _inbox(home)["items"] if i["kind"] == "fixture.reminder")
    assert r["group"] == "needs_you" and r["data"]["fixture_id"] == str(fx.id) and r["data"]["starts_at"]
