# ruff: noqa: F811, F401, RUF059
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from app.domains.leagues.season_run import play_due
from app.domains.match import live
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr
from tests.api.test_season_play import _get, _started, mk


@pytest.fixture
def flag(engine: Engine):  # type: ignore[no-untyped-def]
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name='live_matches'"))
    yield
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=false where name='live_matches'"))


def _go_live(client: TestClient, mk, engine: Engine) -> tuple[str, Mgr, Mgr, Mgr, Mgr]:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    with engine.begin() as c:
        f = c.execute(text("select id, home_club_id h, away_club_id a from fixtures where season_id=:s and "
                           "stage='league' order by scheduled_at, id limit 1"), {"s": sid}).one()
        c.execute(text("update fixtures set scheduled_at = now() - interval '1 second' where id=:f"), {"f": f.id})
    play_due(engine)
    by = {str(m.cid): m for m in ms}
    others = [m for m in ms if str(m.cid) not in (str(f.h), str(f.a))]
    return str(f.id), by[str(f.h)], by[str(f.a)], others[0], others[1]


def _cmd(m: Mgr, fid: str, body: dict[str, Any], key: str | None = None) -> Any:
    return m.c.post(f"/v1/fixtures/{fid}/commands", json=body,
                    headers=auth(m.tok, key or uuid.uuid4().hex))


def _due(engine: Engine, fid: str) -> None:
    with engine.begin() as c:
        c.execute(text("update match_attempts set window_ends_at = now() - interval '1 second' "
                       "where fixture_id=:f"), {"f": fid})


def test_start_view_and_privacy(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, out1, _ = _go_live(client, mk, engine)
    v = _get(h, f"/v1/fixtures/{fid}/live")
    assert v["status"] == "live" and v["over_no"] == 0 and v["innings"] == 1
    assert v["my_side"] in ("bat", "bowl") and v["score"]["balls"] == 0
    assert "seed" not in str(v).lower()
    # an outsider cannot see or command the match, and cannot tell it exists
    assert out1.c.get(f"/v1/fixtures/{fid}/live", headers=auth(out1.tok)).status_code == 404
    assert _cmd(out1, fid, {"over_no": 0, "intent": "attack"}).status_code == 404
    # the opponent's command never appears in my view
    bowl_side = h if v["my_side"] == "bowl" else a
    bv = _get(bowl_side, f"/v1/fixtures/{fid}/live")
    pick = bv["bowlers"][-1]["id"]
    assert _cmd(bowl_side, fid, {"over_no": 0, "intent": "attack", "bowler": pick}).status_code == 200
    other = a if bowl_side is h else h
    assert _get(other, f"/v1/fixtures/{fid}/live")["my_command"] is None
    assert _get(bowl_side, f"/v1/fixtures/{fid}/live")["my_command"]["bowler"] == pick
    with engine.begin() as c:
        assert c.execute(text("select status from fixtures where id=:f"), {"f": fid}).scalar_one() == "live"
        assert c.execute(text("select count(*) from fixture_clubs where fixture_id=:f and live"),
                         {"f": fid}).scalar_one() == 2


def test_command_validation(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, _, _ = _go_live(client, mk, engine)
    v = _get(h, f"/v1/fixtures/{fid}/live")
    bat, bowl = (h, a) if v["my_side"] == "bat" else (a, h)
    assert _cmd(bowl, fid, {"over_no": 3, "intent": "attack"}).json()["code"] == "STALE_VERSION"
    assert _cmd(bowl, fid, {"over_no": 0, "bowler": "nobody"}).status_code == 422
    assert _cmd(bat, fid, {"over_no": 0, "bowler": "x"}).status_code == 422       # batting side cannot pick a bowler
    assert _cmd(bat, fid, {"over_no": 0, "intent": "defend"}).status_code == 422  # not a batting approach
    assert _cmd(bat, fid, {"over_no": 0, "next_batter": "nobody"}).status_code == 422
    assert _cmd(bat, fid, {"over_no": 0, "impact": {"incoming": "x", "outgoing": "y"}}).status_code == 422
    ok = _cmd(bat, fid, {"over_no": 0, "intent": "attack"}, "same-key-123456")
    assert ok.status_code == 200 and ok.json()["revision"] == 1
    again = _cmd(bat, fid, {"over_no": 0, "intent": "attack"}, "same-key-123456")
    assert again.json()["revision"] == 1 and again.headers["Idempotent-Replayed"] == "true"
    assert _cmd(bat, fid, {"over_no": 0, "intent": "safe"}).json()["revision"] == 2
    _due(engine, fid)
    late = _cmd(bat, fid, {"over_no": 0, "intent": "balanced"})
    assert late.status_code == 409 and late.json()["code"] == "MATCH_WINDOW_CLOSED"


def test_play_to_completion_exactly_once(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, _, _ = _go_live(client, mk, engine)
    v = _get(h, f"/v1/fixtures/{fid}/live")
    bowl = h if v["my_side"] == "bowl" else a
    chosen = _get(bowl, f"/v1/fixtures/{fid}/live")["bowlers"][-1]["id"]
    assert _cmd(bowl, fid, {"over_no": 0, "bowler": chosen}).status_code == 200
    # a tick before the window closes does nothing
    assert live.live_due(engine) >= 1
    assert _get(h, f"/v1/fixtures/{fid}/live")["over_no"] == 0
    for _ in range(80):
        _due(engine, fid)
        live.live_due(engine)
        _due(engine, fid)  # a second tick in the same window: idempotent per window
        with engine.begin() as c:
            st = c.execute(text("select status from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
        if st == "complete":
            break
    assert st == "complete"
    with engine.begin() as c:
        m = c.execute(text("select * from matches where fixture_id=:f"), {"f": fid}).mappings().all()
        assert len(m) == 1 and m[0]["mode"] == "live" and m[0]["engine_version"] == "v3"
        a_ = c.execute(text("select overs_done from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
        assert c.execute(text("select count(*) from match_overs where fixture_id=:f"), {"f": fid}).scalar_one() == a_
        first = c.execute(text("select bowler_id from match_overs where fixture_id=:f and over_no=0"),
                          {"f": fid}).scalar_one()
        assert first == chosen  # the accepted command was applied
        assert c.execute(text("select status from fixtures where id=:f"), {"f": fid}).scalar_one() == "completed"
        assert c.execute(text("select count(*) from fixture_clubs where fixture_id=:f and live"),
                         {"f": fid}).scalar_one() == 0
        # deterministic replay reproduces the recorded result exactly
        s, _ = live.replay(c, uuid.UUID(fid))
        hi = next(i for i in s["innings"] if i["bat"] == 0)
        assert (hi["runs"], hi["wickets"]) == (m[0]["home_runs"], m[0]["home_wickets"])
    # advancing a finished match is a no-op and cannot write a second result
    with engine.begin() as c:
        assert live.advance(c, uuid.UUID(fid)) == "skipped"
    table = _get(h, f"/v1/seasons/{_sid(engine, fid)}/standings")
    assert sum(q["played"] for q in table) == 2
    done = _get(h, f"/v1/fixtures/{fid}/live")
    assert done["status"] == "complete" and done["bowlers"] == [] and done["batters"] == []
    assert isinstance(done["reason"], str) and done["reason"] and done["super_overs"] >= 0


def _sid(engine: Engine, fid: str) -> str:
    with engine.begin() as c:
        return str(c.execute(text("select season_id from fixtures where id=:f"), {"f": fid}).scalar_one())


def test_logs_are_immutable(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, _, _ = _go_live(client, mk, engine)
    bat = h if _get(h, f"/v1/fixtures/{fid}/live")["my_side"] == "bat" else a
    assert _cmd(bat, fid, {"over_no": 0, "intent": "attack"}).status_code == 200
    for sql in ("update match_commands set command='{}'::jsonb where fixture_id=:f",
                "delete from match_commands where fixture_id=:f",
                "update match_attempts set seed='x' where fixture_id=:f",
                "update match_attempts set origin='{}'::jsonb where fixture_id=:f",
                "delete from match_attempts where fixture_id=:f"):
        with pytest.raises(DBAPIError), engine.begin() as c:
            c.execute(text(sql), {"f": fid})
    _due(engine, fid)
    live.live_due(engine)
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update match_overs set score='0/0' where fixture_id=:f"), {"f": fid})


def test_flag_off_keeps_auto_play(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    with engine.begin() as c:
        fid = c.execute(text("select id from fixtures where season_id=:s and stage='league' order by id limit 1"),
                        {"s": sid}).scalar_one()
        c.execute(text("update fixtures set scheduled_at = now() - interval '1 second' where id=:f"), {"f": fid})
    assert play_due(engine) == 1
    with engine.begin() as c:
        assert c.execute(text("select mode from matches where fixture_id=:f"), {"f": fid}).scalar_one() == "auto"
        assert c.execute(text("select count(*) from match_attempts where fixture_id=:f"),
                         {"f": fid}).scalar_one() == 0


def test_no_selling_or_trading_while_a_club_is_live(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, out1, _ = _go_live(client, mk, engine)
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null"))
    mine = client.get("/v1/club/roster", headers=auth(h.tok)).json()["players"]
    theirs = client.get("/v1/club/roster", headers=auth(out1.tok)).json()["players"]
    r = client.post("/v1/market/auctions", headers=auth(h.tok, h.key()),
                    json={"player_id": mine[-1]["id"], "reserve_lakh": 100, "duration_hours": 2})
    assert r.status_code == 409 and r.json()["code"] == "MATCH_LOCKED", r.text
    # a trade is refused when either side is in a live match
    body = {"to_club_id": out1.cid, "give_player_ids": [mine[-1]["id"]], "get_player_ids": [theirs[-1]["id"]],
            "topup_lakh": 0}
    r = client.post("/v1/trades", json=body, headers=auth(h.tok, h.key()))
    assert r.status_code == 409 and r.json()["code"] == "MATCH_LOCKED", r.text
    back = {"to_club_id": h.cid, "give_player_ids": [theirs[-1]["id"]], "get_player_ids": [mine[-1]["id"]],
            "topup_lakh": 0}
    r = client.post("/v1/trades", json=back, headers=auth(out1.tok, out1.key()))
    assert r.status_code == 409 and r.json()["code"] == "MATCH_LOCKED", r.text
    # a club that is not playing can still sell
    r = client.post("/v1/market/auctions", headers=auth(out1.tok, out1.key()),
                    json={"player_id": theirs[-1]["id"], "reserve_lakh": 100, "duration_hours": 2})
    assert r.status_code == 201, r.text


def test_settlement_waits_while_the_seller_is_in_a_live_match(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    from app.db import run_in_transaction
    from app.domains.market.settlement import settle_auction
    _, h, a, out1, _ = _go_live(client, mk, engine)
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null"))
    pid = client.get("/v1/club/roster", headers=auth(out1.tok)).json()["players"][-1]["id"]
    r = client.post("/v1/market/auctions", headers=auth(out1.tok, out1.key()),
                    json={"player_id": pid, "reserve_lakh": 100, "duration_hours": 2})
    assert r.status_code == 201, r.text
    aid = r.json()["id"]
    assert h.bid(aid, 150).status_code == 200
    with engine.begin() as c:  # the auction ends while the seller's club is playing
        c.execute(text("update auctions set original_end_at=now()-interval '1 second', "
                       "end_at=now()-interval '1 second' where id=:a"), {"a": aid})
        c.execute(text("update fixture_clubs set live=true where (fixture_id, club_id) = "
                       "(select fixture_id, club_id from fixture_clubs where club_id=:c limit 1)"), {"c": out1.cid})
    assert run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(aid))) == "deferred"
    assert client.get(f"/v1/market/auctions/{aid}", headers=auth(h.tok)).json()["status"] == "open"
    assert client.get("/v1/club/roster", headers=auth(out1.tok)).json()["players"][-1]["id"] == pid
    with engine.begin() as c:  # the match ends: now it settles
        c.execute(text("update fixture_clubs set live=false where club_id=:c"), {"c": out1.cid})
    assert run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(aid))) == "sold"


def test_scorecard_only_after_completion_and_only_for_participants(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, h, a, out1, _ = _go_live(client, mk, engine)
    # still live: no scorecard (nothing about unplayed balls is exposed)
    assert h.c.get(f"/v1/fixtures/{fid}/scorecard", headers=auth(h.tok)).status_code == 409
    for _ in range(80):
        _due(engine, fid)
        live.live_due(engine)
        with engine.begin() as c:
            st = c.execute(text("select status from match_attempts where fixture_id=:f"), {"f": fid}).scalar_one()
        if st == "complete":
            break
    assert st == "complete"
    r = h.c.get(f"/v1/fixtures/{fid}/scorecard", headers=auth(h.tok))
    assert r.status_code == 200, r.text
    sc = r.json()
    assert len(sc["innings"]) >= 2
    with engine.begin() as c:
        m = c.execute(text("select * from matches where fixture_id=:f"), {"f": fid}).mappings().one()
    home = next(i for i in sc["innings"] if i["batting_club_id"] == str(h.cid))
    assert (home["runs"], home["wickets"]) == (m["home_runs"], m["home_wickets"])
    first = sc["innings"][0]
    assert first["batters"] and first["bowlers"]
    assert {"name", "runs", "balls", "fours", "sixes", "out", "dismissal"} <= set(first["batters"][0])
    assert {"name", "balls", "runs", "wickets"} <= set(first["bowlers"][0])
    assert "seed" not in str(sc).lower()
    assert out1.c.get(f"/v1/fixtures/{fid}/scorecard", headers=auth(out1.tok)).status_code == 404


def test_live_view_from_snapshots_equals_a_cold_full_replay(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    """Polls resume from the latest over-boundary snapshot; a cold cache (full replay) must give the same view,
    and the view never carries the snapshot, the seed or any RNG state."""
    from app.domains.match.snapshots import CACHE
    fid, h, a, _, _ = _go_live(client, mk, engine)
    for k in range(12):
        _due(engine, fid)
        live.live_due(engine)
        CACHE.clear()
        cold = _get(h, f"/v1/fixtures/{fid}/live")
        hits = CACHE.hits
        warm = _get(h, f"/v1/fixtures/{fid}/live")
        assert CACHE.hits > hits, k  # the second poll resumed from a snapshot
        for v in (cold, warm):
            v.pop("server_time")
        assert warm == cold, k
        low = str(warm).lower()
        assert "seed" not in low and "snapshot" not in low and "rng" not in low
    with engine.begin() as c:
        CACHE.clear()
        s_cold, _ = live.replay(c, uuid.UUID(fid))
        s_warm, _ = live.replay(c, uuid.UUID(fid))
    assert s_cold == s_warm


def test_live_lists_carry_own_players_specialisations(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    """The bowler picker names each of my bowlers' specialisations, from the same rule the profile uses,
    and the batting side gets no bowler list at all (so no opponent data leaks)."""
    from app.domains.players.specialisations import COLUMNS, codes

    fid, h, a, _, _ = _go_live(client, mk, engine)
    v = _get(h, f"/v1/fixtures/{fid}/live")
    bowl_side, bat_side = (h, a) if v["my_side"] == "bowl" else (a, h)
    bv = _get(bowl_side, f"/v1/fixtures/{fid}/live")
    assert bv["bowlers"] and _get(bat_side, f"/v1/fixtures/{fid}/live")["bowlers"] == []
    with engine.begin() as c:
        rows = {str(r["id"]): r for r in c.execute(text(f"select {', '.join(COLUMNS)} from players "
                                                        "where club_id=:c"), {"c": bowl_side.cid}).mappings()}
    for b in bv["bowlers"]:
        assert b["specialisations"] == codes(rows[b["id"]])
    assert any(b["specialisations"] for b in bv["bowlers"])


_TACTICS = ("intent", "attack", "defend", "balanced", "adaptive", "plan", "seed", "my_command", "bowlers",
            "batters", "impact\"", "playbook")


def _play_out(engine: Engine, fid: str) -> None:
    for _ in range(80):
        _due(engine, fid)
        live.live_due(engine)
        with engine.begin() as c:
            if c.execute(text("select status from match_attempts where fixture_id=:f"),
                         {"f": fid}).scalar_one() == "complete":
                return
    raise AssertionError("match did not finish")


def test_participant_view_carries_the_public_feed_and_own_alerts(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                                flag) -> None:
    fid, h, a, _, _ = _go_live(client, mk, engine)
    for _ in range(3):
        _due(engine, fid)
        live.live_due(engine)
    v = _get(h, f"/v1/fixtures/{fid}/live")
    f = v["feed"]
    assert v["over_no"] == 3 and f["scoreboard"]["innings"][0]["balls"] >= 18
    assert len(f["commentary"]) >= 18 and f["last_seq"] == f["commentary"][-1]["seq"]
    assert len(f["crease"]) == 2 and f["bowler"] is not None and len(f["recent_overs"]) == 3
    assert isinstance(v["alerts"], list) and len(v["alerts"]) <= 3
    tail = _get(h, f"/v1/fixtures/{fid}/live?since={f['last_seq']}")["feed"]["commentary"]
    assert tail == []
    assert h.c.get(f"/v1/fixtures/{fid}/live?since=-1", headers=auth(h.tok)).status_code == 422


def test_spectators_watch_without_any_tactical_data(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                    flag) -> None:
    fid, h, a, out1, _ = _go_live(client, mk, engine)
    v = _get(h, f"/v1/fixtures/{fid}/live")
    bowl = h if v["my_side"] == "bowl" else a
    assert _cmd(bowl, fid, {"over_no": 0, "intent": "defend"}).status_code == 200
    for _ in range(2):
        _due(engine, fid)
        live.live_due(engine)
    # a manager in the same season who is not playing this match may watch
    r = out1.c.get(f"/v1/fixtures/{fid}/watch", headers=auth(out1.tok))
    assert r.status_code == 200, r.text
    w = r.json()
    assert w["status"] == "live" and w["over_no"] == 2
    assert {w["home_club_id"], w["away_club_id"]} == {str(h.cid), str(a.cid)}
    assert len(w["feed"]["commentary"]) >= 12
    blob = r.text.lower()
    for banned in _TACTICS:
        assert banned not in blob, banned
    # the participants' own view is unchanged by spectators, and watching never lets anyone command
    assert _cmd(out1, fid, {"over_no": 2, "intent": "attack"}).status_code == 404
    # a public league is watchable by any signed-in manager
    stranger = mk()
    assert stranger.c.get(f"/v1/fixtures/{fid}/watch", headers=auth(stranger.tok)).status_code == 200
    # ...but a private league is not, and a missing fixture is a plain 404
    with engine.begin() as c:
        c.execute(text("update leagues set visibility='private' where id=(select s.league_id from seasons s "
                       "join fixtures f on f.season_id=s.id where f.id=:f)"), {"f": fid})
    assert stranger.c.get(f"/v1/fixtures/{fid}/watch", headers=auth(stranger.tok)).status_code == 404
    assert out1.c.get(f"/v1/fixtures/{fid}/watch", headers=auth(out1.tok)).status_code == 200
    assert out1.c.get(f"/v1/fixtures/{uuid.uuid4()}/watch", headers=auth(out1.tok)).status_code == 404


def test_watch_is_off_with_the_live_flag(client: TestClient, mk, engine: Engine, flag) -> None:  # type: ignore[no-untyped-def]
    fid, _, _, out1, _ = _go_live(client, mk, engine)
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=false where name='live_matches'"))
    assert out1.c.get(f"/v1/fixtures/{fid}/watch", headers=auth(out1.tok)).status_code == 404


def test_toss_choice_stays_hidden_from_spectators_until_play(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                             flag) -> None:
    fid, h, a, out1, _ = _go_live(client, mk, engine)
    v = _get(h, f"/v1/fixtures/{fid}/live")
    winner = h if v["toss"]["winner_club_id"] == str(h.cid) else a
    r = winner.c.post(f"/v1/fixtures/{fid}/toss", json={"choice": "field"}, headers=auth(winner.tok, uuid.uuid4().hex))
    assert r.status_code == 200, r.text
    assert _get(out1, f"/v1/fixtures/{fid}/watch")["toss"]["choice"] is None
    _due(engine, fid)
    live.live_due(engine)
    assert _get(out1, f"/v1/fixtures/{fid}/watch")["toss"]["choice"] == "field"


def test_match_continues_and_finishes_with_nobody_at_the_controls(client: TestClient, mk, engine: Engine,  # type: ignore[no-untyped-def]
                                                                  flag) -> None:
    """Automatic continuation: neither manager opens the match or sends a command; saved plans play it out."""
    fid, h, a, out1, _ = _go_live(client, mk, engine)
    _play_out(engine, fid)
    with engine.begin() as c:
        assert c.execute(text("select count(*) from match_commands where fixture_id=:f"), {"f": fid}).scalar_one() == 0
        assert c.execute(text("select count(*) from matches where fixture_id=:f"), {"f": fid}).scalar_one() == 1
    w = _get(out1, f"/v1/fixtures/{fid}/watch")
    assert w["status"] == "complete" and w["reason"]
    assert w["feed"]["crease"] == [] and len(w["feed"]["scoreboard"]["innings"]) == 2
    # a reconnecting participant resumes from the authoritative state, not from anything cached on the device
    v = _get(h, f"/v1/fixtures/{fid}/live")
    assert v["status"] == "complete" and v["feed"]["scoreboard"] == w["feed"]["scoreboard"]
    assert v["feed"]["commentary"] == w["feed"]["commentary"]
