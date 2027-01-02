"""Market discovery (spec 4.2-4.8, 4.14): filters, sorting, watchlist, saved searches, notices, My bids states."""
import uuid
from datetime import datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.db import run_in_transaction
from app.domains.market import discovery as dv
from app.domains.market.feeder import seed_initial_lots
from app.domains.market.settlement import settle_auction
from app.domains.players.starter import roster_legal_without
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr


@pytest.fixture
def mk(client: TestClient, token):  # type: ignore[no-untyped-def]
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                        headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def _list_player(client: TestClient, engine: Engine, s: Mgr, idx: int, reserve: int = 100, **attrs: Any) -> str:
    """List the idx-th last roster player after stamping distinctive attributes on it.

    Starter squads are random, so about 1 in 150 cannot sell its two weakest players and stay legal;
    walk up the roster to the first player whose sale keeps the squad legal (same rule as the API)."""
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id=:c"), {"c": s.cid})
    ids = [p["id"] for p in client.get("/v1/club/roster", headers=auth(s.tok)).json()["players"]]
    with engine.begin() as c:
        live = {str(r.player_id) for r in c.execute(text(
            "select player_id from auctions where seller_club_id=:c and status in ('open','pending')"),
            {"c": s.cid})}
        pid = next(p for p in reversed(ids[:len(ids) - idx + 1])
                   if roster_legal_without(c, uuid.UUID(s.cid), live | {p}))
    if attrs:
        sets = ", ".join(f"{k}=:{k}" for k in attrs)
        with engine.begin() as c:
            c.execute(text(f"update players set {sets} where id=:p"), {**attrs, "p": pid})
    r = client.post("/v1/market/auctions", headers=auth(s.tok, s.key()),
                    json={"player_id": pid, "reserve_lakh": reserve, "duration_hours": 2})
    assert r.status_code == 201, r.text
    return r.json()["id"]  # type: ignore[no-any-return]


def _search(m: Mgr, **q: Any) -> Any:
    return m.c.get("/v1/market/auctions", params=q, headers=auth(m.tok))


def _ids(resp: Any) -> list[str]:
    assert resp.status_code == 200, resp.text
    return [i["id"] for i in resp.json()["items"]]


def _inbox_kinds(m: Mgr) -> list[str]:
    return [i["kind"] for i in m.c.get("/v1/inbox?limit=50", headers=auth(m.tok)).json()["items"]]


def _end(engine: Engine, aid: str) -> None:
    with engine.begin() as c:
        c.execute(text("update auctions set original_end_at=now()-interval '1 second', "
                       "end_at=now()-interval '1 second' where id=:a"), {"a": aid})


def test_filters_ranges_and_attribute_thresholds(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    old = _list_player(client, engine, s, 1, age=49, rating=7, potential=9, batting=97)
    young = _list_player(client, engine, s, 2, reserve=300, age=49, rating=8, potential=11, batting=20)
    both = _ids(_search(b, age_min=49, rating_max=8, limit=50))
    assert {old, young} <= set(both)
    assert _ids(_search(b, age_min=49, rating_max=8, batting_min=90, limit=50)) == [old]
    assert _ids(_search(b, age_min=49, rating_max=8, potential_min=10, limit=50)) == [young]
    assert _ids(_search(b, age_min=49, rating_max=8, price_min=200, limit=50)) == [young]
    assert _ids(_search(b, age_min=49, rating_max=8, price_max=150, limit=50)) == [old]
    assert _search(b, age_min=30, age_max=20).status_code == 422  # inverted range
    assert _search(b, rating_min=120).status_code == 422
    assert _search(b, role="Captain").status_code == 422
    assert _search(b, colour="red").status_code == 422  # unknown parameters are refused


def test_sorting_and_paging(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    a1 = _list_player(client, engine, s, 1, reserve=500, age=48, rating=2, potential=30)
    a2 = _list_player(client, engine, s, 2, reserve=200, age=47, rating=4, potential=20)
    flt = {"age_min": 47, "age_max": 48, "rating_max": 4, "limit": 50}
    assert _ids(_search(b, **flt, sort="price_asc")) == [a2, a1]
    assert _ids(_search(b, **flt, sort="rating_desc")) == [a2, a1]
    assert _ids(_search(b, **flt, sort="potential_desc")) == [a1, a2]
    assert _ids(_search(b, **flt, sort="age_asc")) == [a2, a1]
    assert _ids(_search(b, **flt, sort="recent")) == [a2, a1]
    # Position paging on a non-default sort visits each row once.
    p1 = _search(b, **{**flt, "limit": 1}, sort="price_asc").json()
    assert [i["id"] for i in p1["items"]] == [a2] and p1["next_cursor"]
    p2 = _search(b, **{**flt, "limit": 1}, sort="price_asc", cursor=p1["next_cursor"]).json()
    assert [i["id"] for i in p2["items"]] == [a1] and p2["next_cursor"] is None
    # A cursor from one sort cannot be replayed on another.
    assert _search(b, sort="ending", cursor=p1["next_cursor"]).status_code == 422
    assert _search(b, cursor="not-a-cursor").status_code == 422


def test_status_filters_ending_soon_and_leading(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    soon = _list_player(client, engine, s, 1, age=46, rating=3)
    later = _list_player(client, engine, s, 2, age=46, rating=3)
    with engine.begin() as c:
        c.execute(text("update auctions set end_at=now()+interval '20 minutes', "
                       "original_end_at=now()+interval '20 minutes' where id=:a"), {"a": soon})
    flt = {"age_min": 46, "age_max": 46, "rating_max": 3}
    assert _ids(_search(b, **flt, status="ending_soon")) == [soon]
    assert b.bid(later, 100).status_code == 200
    assert _ids(_search(b, **flt, status="leading")) == [later]
    assert _ids(_search(s, **flt, status="leading")) == []


def test_system_lots_are_identified_and_filterable(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    peer = _list_player(client, engine, s, 1)
    q = text("select id::text from auctions where kind='system' and status='open'")
    with engine.begin() as c:  # other tests may already have left system lots open; add exactly one more
        before = set(c.execute(q).scalars())
    run_in_transaction(engine, lambda c: seed_initial_lots(c, target=len(before) + 1, hours=2))
    with engine.begin() as c:
        (sys_id,) = set(c.execute(q).scalars()) - before  # the one new lot, whatever else is open
    got = b.auction(sys_id)
    assert got["is_system"] is True and got["seller_name"] is None
    assert b.auction(peer)["is_system"] is False and b.auction(peer)["seller_name"]
    sys_only = _ids(_search(b, source="system", sort="recent", limit=50))
    assert sys_id in sys_only and peer not in sys_only
    assert sys_id not in _ids(_search(b, source="peer", sort="recent", limit=50))


def test_watchlist_is_private_capped_and_shows_outcome(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, w, other = mk(), mk(), mk()
    aid = _list_player(client, engine, s, 1, age=45, rating=5)
    r = client.put(f"/v1/market/auctions/{aid}/watch", headers=auth(w.tok, w.key()))
    assert r.status_code == 200 and r.json()["watched"] is True
    again = client.put(f"/v1/market/auctions/{aid}/watch", headers=auth(w.tok, w.key()))
    assert again.status_code == 200  # watching twice is harmless
    assert w.auction(aid)["watched"] is True
    assert other.auction(aid)["watched"] is False  # nobody else can see who watches
    assert [i["id"] for i in client.get("/v1/me/watchlist", headers=auth(w.tok)).json()] == [aid]
    assert _ids(_search(w, status="watched", limit=50)) == [aid]
    assert client.put(f"/v1/market/auctions/{uuid.uuid4()}/watch", headers=auth(w.tok, w.key())).status_code == 404
    # The final outcome stays readable for a watcher (and only for people involved).
    _end(engine, aid)
    assert run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(aid))) == "expired"
    assert w.auction(aid)["status"] == "expired"
    assert other.c.get(f"/v1/market/auctions/{aid}", headers=auth(other.tok)).status_code == 404
    wl = client.get("/v1/me/watchlist", headers=auth(w.tok)).json()
    assert wl[0]["id"] == aid and wl[0]["status"] == "expired"
    assert "auction.ended" in _inbox_kinds(w)
    closed = _list_player(client, engine, s, 2)
    _end(engine, closed)
    assert client.put(f"/v1/market/auctions/{closed}/watch", headers=auth(w.tok, w.key())).status_code == 409
    d = client.delete(f"/v1/market/auctions/{aid}/watch", headers=auth(w.tok, w.key()))
    assert d.status_code == 200 and d.json()["watched"] is False
    assert client.get("/v1/me/watchlist", headers=auth(w.tok)).json() == []
    # Cap: the 101st watch is refused.
    with engine.begin() as c:
        c.execute(text("insert into auction_watches (club_id, auction_id) select :c, a.id from auctions a "
                       "where a.id <> :x limit :n"), {"c": w.cid, "x": aid, "n": dv.MAX_WATCHES})
        have = c.execute(text("select count(*) from auction_watches where club_id=:c"), {"c": w.cid}).scalar_one()
    if have >= dv.MAX_WATCHES:
        fresh = _list_player(client, engine, s, 3)
        full = client.put(f"/v1/market/auctions/{fresh}/watch", headers=auth(w.tok, w.key()))
        assert full.status_code == 422 and full.json()["details"]["limit"] == dv.MAX_WATCHES


def test_notices_leading_outbid_extended_ending_and_result(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b, w = mk(), mk(), mk(), mk()
    aid = _list_player(client, engine, s, 1)
    assert client.put(f"/v1/market/auctions/{aid}/watch", headers=auth(w.tok, w.key())).status_code == 200
    assert a.bid(aid, 150).json()["leading"] is True
    assert "bid.leading" in _inbox_kinds(a)
    # Ending soon: sent once to bidders and watchers, never to the seller.
    with engine.begin() as c:
        c.execute(text("update auctions set end_at=now()+interval '5 minutes', "
                       "original_end_at=now()+interval '5 minutes' where id=:a"), {"a": aid})
    assert dv.notify_ending(engine) >= 1
    dv.notify_ending(engine)  # a second sweep must not repeat it
    for m in (a, w):
        assert _inbox_kinds(m).count("auction.ending") == 1
    assert "auction.ending" not in _inbox_kinds(s)
    # A late bid extends the deadline: followers other than the bidder hear about it.
    with engine.begin() as c:
        c.execute(text("update auctions set end_at=now()+interval '10 seconds', "
                       "original_end_at=now()+interval '10 seconds' where id=:a"), {"a": aid})
    r = b.bid(aid, 400)
    assert r.status_code == 200 and r.json()["extended"] is True and r.json()["leading"] is True
    assert "bid.outbid" in _inbox_kinds(a)
    out = next(i for i in client.get("/v1/inbox?limit=50", headers=auth(a.tok)).json()["items"] if i["kind"] == "bid.outbid")
    def _t(v: str) -> datetime:  # same instant; the API writes "Z", the outbox "+00:00"
        return datetime.fromisoformat(v)
    assert _t(out["data"]["end_at"]) == _t(r.json()["end_at"]) and "max_lakh" not in out["data"]  # clock yes, maxima never
    assert "auction.extended" in _inbox_kinds(a) and "auction.extended" in _inbox_kinds(w)
    assert "auction.extended" not in _inbox_kinds(b)
    # Outcome: the winner gets won, the loser and watcher get ended.
    _end(engine, aid)
    assert run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(aid))) == "sold"
    assert "auction.won" in _inbox_kinds(b)
    assert "auction.ended" in _inbox_kinds(a) and "auction.ended" in _inbox_kinds(w)
    assert "auction.ended" not in _inbox_kinds(b)
    item = next(i for i in client.get("/v1/inbox?limit=50", headers=auth(w.tok)).json()["items"]
                if i["kind"] == "auction.ended")
    assert item["data"] == {"auction_id": aid, "status": "sold"}  # no price paid by whom, no maxima


def test_my_bids_states(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, a, b = mk(), mk(), mk()
    x = _list_player(client, engine, s, 1)
    y = _list_player(client, engine, s, 2)
    assert a.bid(x, 200).status_code == 200 and b.bid(x, 300).status_code == 200
    assert a.bid(y, 200).status_code == 200

    def states(m: Mgr) -> dict[str, str]:
        return {i["id"]: i["my_state"] for i in m.c.get("/v1/me/bids", headers=auth(m.tok)).json()}
    assert states(a) == {x: "outbid", y: "leading"}
    assert states(b) == {x: "leading"}
    _end(engine, x)
    assert states(b)[x] == "awaiting_settlement"
    assert run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(x))) == "sold"
    assert states(a)[x] == "lost" and states(b)[x] == "won"
    with engine.begin() as c:  # make the sale invalid at settlement: the escrow is returned, state cancelled
        c.execute(text("update players set status='retired', club_id=null where id in (select id from players "
                       "where club_id=:c and id not in (select player_id from auctions) limit 3)"), {"c": s.cid})
    _end(engine, y)
    assert run_in_transaction(engine, lambda c: settle_auction(c, uuid.UUID(y))) == "cancelled"
    assert states(a)[y] == "cancelled"
    assert b.auction(x)["my_max_lakh"] == 300 and "my_max_lakh" in a.auction(x)
    assert a.auction(x)["my_max_lakh"] == 200  # each club only ever sees its own maximum


def test_saved_searches_new_matches_seen_caps(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    crit = {"age_min": 44, "age_max": 44, "rating_max": 6, "sort": "price_asc"}
    r = client.post("/v1/me/saved-searches", json={"name": "Old  hands", "criteria": crit},
                    headers=auth(b.tok, "save-key-0001"))
    assert r.status_code == 201, r.text
    saved = r.json()
    assert saved["name"] == "Old hands" and saved["criteria"]["age_min"] == 44 and saved["new_count"] == 0
    replay = client.post("/v1/me/saved-searches", json={"name": "Old  hands", "criteria": crit},
                         headers=auth(b.tok, "save-key-0001"))
    assert replay.status_code == 201 and replay.headers["Idempotent-Replayed"] == "true"
    dup = client.post("/v1/me/saved-searches", json={"name": "old hands", "criteria": {}},
                      headers=auth(b.tok, b.key()))
    assert dup.status_code == 422
    bad = client.post("/v1/me/saved-searches", json={"name": "x", "criteria": {"age_min": 40, "age_max": 20}},
                      headers=auth(b.tok, b.key()))
    assert bad.status_code == 422
    aid = _list_player(client, engine, s, 1, age=44, rating=6)
    lst = client.get("/v1/me/saved-searches", headers=auth(b.tok)).json()
    assert len(lst) == 1 and lst[0]["new_count"] == 1 and lst[0]["match_count"] == 1
    assert _ids(_search(b, **crit)) == [aid]  # the same criteria drive the live search
    seen = client.post(f"/v1/me/saved-searches/{saved['id']}/seen", headers=auth(b.tok, b.key()))
    assert seen.status_code == 200 and seen.json()["new_count"] == 0 and seen.json()["match_count"] == 1
    # Other clubs cannot see or touch it.
    assert client.get("/v1/me/saved-searches", headers=auth(s.tok)).json() == []
    assert client.delete(f"/v1/me/saved-searches/{saved['id']}", headers=auth(s.tok, s.key())).status_code == 404
    for i in range(dv.MAX_SAVED - 1):
        ok = client.post("/v1/me/saved-searches", json={"name": f"s{i}", "criteria": {}},
                         headers=auth(b.tok, b.key()))
        assert ok.status_code == 201
    full = client.post("/v1/me/saved-searches", json={"name": "one more", "criteria": {}},
                       headers=auth(b.tok, b.key()))
    assert full.status_code == 422 and full.json()["details"]["limit"] == dv.MAX_SAVED
    left = client.delete(f"/v1/me/saved-searches/{saved['id']}", headers=auth(b.tok, b.key()))
    assert left.status_code == 200 and len(left.json()) == dv.MAX_SAVED - 1


def test_squad_fit_prefers_roles_the_club_is_short_of(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = mk(), mk()
    assert run_in_transaction(engine, lambda c: dv.role_needs(c, uuid.UUID(b.cid))) == []  # full starter squad
    with engine.begin() as c:  # b loses its spinners: spin becomes its biggest need
        c.execute(text("update players set status='released', club_id=null where club_id=:c and role='Spinner'"),
                  {"c": b.cid})
    assert run_in_transaction(engine, lambda c: dv.role_needs(c, uuid.UUID(b.cid)))[0] == "Spinner"
    spin = _list_player(client, engine, s, 1, age=43, rating=1, role="Spinner")
    bat = _list_player(client, engine, s, 2, age=43, rating=1, role="Opener")
    flt = {"age_min": 43, "age_max": 43, "rating_max": 1}
    assert _ids(_search(b, **flt, fit="true")) == [spin]
    assert _ids(_search(b, **flt, sort="fit"))[0] == spin and bat in _ids(_search(b, **flt, sort="fit"))
    # The page tells the client which roles drive "fit", so an empty result can be explained.
    page = _search(b, **flt, fit="true").json()
    assert page["needs"][0] == "Spinner"
    assert _search(mk(), **flt, fit="true").json()["needs"] == []  # a fresh, full squad: nothing to fit
    assert _search(b, **flt).json()["needs"] is None  # not asked for, not computed


def test_ending_reminder_is_configurable_per_watch(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, on, off, bidder = mk(), mk(), mk(), mk()
    aid = _list_player(client, engine, s, 1)
    r = client.put(f"/v1/market/auctions/{aid}/watch", headers=auth(on.tok, on.key()))
    assert r.json() == {"auction_id": aid, "watched": True, "ending_alert": True}  # watching opts in by default
    r = client.put(f"/v1/market/auctions/{aid}/watch", json={"ending_alert": False}, headers=auth(off.tok, off.key()))
    assert r.status_code == 200 and r.json()["ending_alert"] is False
    # A bidder who also watches with the reminder off is not reminded either: the switch is theirs.
    assert bidder.bid(aid, 150).status_code == 200
    client.put(f"/v1/market/auctions/{aid}/watch", json={"ending_alert": False}, headers=auth(bidder.tok, bidder.key()))
    assert [i["ending_alert"] for i in client.get("/v1/me/watchlist", headers=auth(off.tok)).json()] == [False]
    with engine.begin() as c:
        c.execute(text("update auctions set end_at=now()+interval '5 minutes', "
                       "original_end_at=now()+interval '5 minutes' where id=:a"), {"a": aid})
    dv.notify_ending(engine)
    assert "auction.ending" in _inbox_kinds(on)
    assert "auction.ending" not in _inbox_kinds(off) and "auction.ending" not in _inbox_kinds(bidder)
    # Turning it back on is the same PUT; the watch is not duplicated and the cap is not charged twice.
    r = client.put(f"/v1/market/auctions/{aid}/watch", json={"ending_alert": True}, headers=auth(off.tok, off.key()))
    assert r.json()["ending_alert"] is True
    assert len(client.get("/v1/me/watchlist", headers=auth(off.tok)).json()) == 1


def test_watchers_hear_when_a_listing_is_withdrawn(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, w = mk(), mk()
    aid = _list_player(client, engine, s, 1)
    client.put(f"/v1/market/auctions/{aid}/watch", headers=auth(w.tok, w.key()))
    assert client.post(f"/v1/market/auctions/{aid}/cancel", headers=auth(s.tok, s.key())).status_code == 200
    assert "auction.withdrawn" in _inbox_kinds(w)
    assert "auction.withdrawn" not in _inbox_kinds(s)
    item = next(i for i in client.get("/v1/inbox?limit=50", headers=auth(w.tok)).json()["items"]
                if i["kind"] == "auction.withdrawn")
    assert item["data"] == {"auction_id": aid} and item["title"] == "Listing withdrawn"
    # The watchlist keeps it, marked cancelled, so the star does not silently vanish.
    got = client.get("/v1/me/watchlist", headers=auth(w.tok)).json()
    assert [(g["id"], g["status"]) for g in got] == [(aid, "cancelled")]
