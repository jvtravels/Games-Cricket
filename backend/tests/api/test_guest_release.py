"""Guest inactivity release (founder decision 2027-01-01: warn, then release; flag `guest_release`, default off).

A guest's activity is the last authenticated request, recorded on the database clock at most once every 10
minutes. From day 23 a returning guest is warned; at day 30 the worker releases the club: open trade offers are
withdrawn through the trade domain (escrow back through the ledger), the players go back to the free pool, and the
club is detached and hidden. The ledger, matches and histories stay. Linked (email) accounts are never released."""
import uuid
from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.accounts import guest_release as gr
from app.domains.leagues.schedule import start_due
from app.domains.leagues.season_run import fast_forward
from app.workers import sweep
from tests.api.conftest import auth
from tests.api.test_auctions import Mgr, _list
from tests.api.test_leagues import _create, _post
from tests.api.test_ledger_invariants import _assert_ledger_sound
from tests.api.test_settlement import _end, _settle


def _name() -> str:
    return f"Club {uuid.uuid4().int % 10**12:012d}"


class Guest:
    def __init__(self, client: TestClient, token: Any) -> None:
        self.sub = uuid.uuid4().hex
        self.client, self.token = client, token
        self.tok = token(sub=self.sub, is_anonymous=True)
        self.name = _name()
        r = client.post("/v1/clubs", json={"name": self.name, "city": "Pune"}, headers=auth(self.tok, "club-key-0001"))
        assert r.status_code == 201, r.text
        self.cid = r.json()["id"]
        self.account = client.get("/v1/me", headers=auth(self.tok)).json()["account_id"]

    def me(self) -> dict[str, Any]:
        r = self.client.get("/v1/me", headers=auth(self.tok))
        assert r.status_code == 200, r.text
        return r.json()  # type: ignore[no-any-return]

    def full(self) -> Mgr:
        """The same login after an email is linked (Supabase keeps the user id)."""
        return Mgr(self.client, self.token(sub=self.sub), self.cid)


def _age(engine: Engine, account: str, days: int, minutes: int = 0) -> None:
    with engine.begin() as c:
        c.execute(text("update accounts set last_seen_at = now() - make_interval(days => :d, mins => :m) "
                       "where id=:a"), {"d": days, "m": minutes, "a": account})


def _force_guest(engine: Engine, account: str) -> None:
    """Test set-up only: a guest whose club took part in things a guest cannot start through the API."""
    with engine.begin() as c:
        c.execute(text("update accounts set is_guest = true where id=:a"), {"a": account})


def _one(engine: Engine, sql: str, **p: Any) -> Any:
    with engine.begin() as c:
        return c.execute(text(sql), p).scalar()


def _released(engine: Engine, cid: str) -> bool:
    return _one(engine, "select released_at is not null from clubs where id=:c", c=cid) is True


@pytest.fixture
def flag_on(engine: Engine) -> Iterator[None]:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name='guest_release'"))
    sweep.reset()
    try:
        yield
    finally:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=false where name='guest_release'"))
        sweep.reset()


@pytest.fixture
def mk(client: TestClient, token: Any) -> Any:
    def make() -> Mgr:
        t = token()
        r = client.post("/v1/clubs", json={"name": _name(), "city": "Pune"}, headers=auth(t, "club-key-0001"))
        assert r.status_code == 201
        return Mgr(client, t, r.json()["id"])
    return make


def test_flag_defaults_off_and_off_releases_and_warns_nothing(client: TestClient, token: Any, engine: Engine) -> None:
    assert _one(engine, "select enabled from feature_flags where name='guest_release'") is False
    g = Guest(client, token)
    _age(engine, g.account, 40)
    assert gr.release_due(engine) == 0
    assert not _released(engine, g.cid)
    me = g.me()
    assert me["club"]["id"] == g.cid and me["guest_notice"] is None
    assert gr.POLICY.version == "guest-release-v1"
    assert (gr.POLICY.warn_after_days, gr.POLICY.release_after_days) == (23, 30)


def test_activity_is_recorded_at_most_every_ten_minutes(client: TestClient, token: Any, engine: Engine) -> None:
    g = Guest(client, token)
    assert _one(engine, "select is_guest from accounts where id=:a", a=g.account) is True
    assert _one(engine, "select last_seen_at > now() - interval '1 minute' from accounts where id=:a",
                a=g.account) is True
    _age(engine, g.account, 0, minutes=5)
    before = _one(engine, "select last_seen_at from accounts where id=:a", a=g.account)
    g.me()
    assert _one(engine, "select last_seen_at from accounts where id=:a", a=g.account) == before  # throttled
    _age(engine, g.account, 0, minutes=11)
    g.me()
    assert _one(engine, "select last_seen_at > now() - interval '1 minute' from accounts where id=:a",
                a=g.account) is True
    # linking an email ends guest status at once (not throttled), and an old guest token cannot bring it back
    full = g.full()
    client.get("/v1/me", headers=auth(full.tok))
    assert _one(engine, "select is_guest from accounts where id=:a", a=g.account) is False
    _age(engine, g.account, 0, minutes=11)
    g.me()
    assert _one(engine, "select is_guest from accounts where id=:a", a=g.account) is False


def test_warning_from_day_23_not_before(client: TestClient, token: Any, engine: Engine, flag_on: None) -> None:
    early, due = Guest(client, token), Guest(client, token)
    _age(engine, early.account, 22, minutes=60 * 23)
    _age(engine, due.account, 23, minutes=1)
    assert early.me()["guest_notice"] is None
    n = due.me()["guest_notice"]
    assert n is not None and n["state"] == "warning", n
    assert "unless you sign in or link an account" in n["message"]
    assert n["release_at"] is not None and n["released_at"] is None
    # the visit reset the clock: the date shown is 30 days from now, and the notice survives the next request
    days = _one(engine, "select extract(epoch from (cast(:r as timestamptz) - now())) / 86400", r=n["release_at"])
    assert 29.9 < float(days) <= 30.0
    assert due.me()["guest_notice"]["state"] == "warning"
    # a linked account is never warned
    linked = Guest(client, token)
    full = linked.full()
    client.get("/v1/me", headers=auth(full.tok))
    _age(engine, linked.account, 25)
    assert client.get("/v1/me", headers=auth(full.tok)).json()["guest_notice"] is None


def test_release_at_day_30_returns_players_withdraws_trades_and_balances_ledger(
        client: TestClient, token: Any, engine: Engine, mk: Any, flag_on: None) -> None:
    g, other = Guest(client, token), mk()
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id in (:a, :b)"),
                  {"a": g.cid, "b": other.cid})
    gp = client.get("/v1/club/roster", headers=auth(g.tok)).json()["players"]
    op = client.get("/v1/club/roster", headers=auth(other.tok)).json()["players"]
    r = other.c.post("/v1/trades", json={"to_club_id": g.cid, "give_player_ids": [op[-1]["id"]],
                                         "get_player_ids": [gp[-1]["id"]], "topup_lakh": 200},
                     headers=auth(other.tok, other.key()))
    assert r.status_code == 201, r.text
    offer = r.json()["id"]
    assert other.wallet()["purse_reserved"] > 0
    welcome_tx = _one(engine, "select count(*) from journal_entries e join ledger_accounts a on a.id=e.account_id "
                              "where a.club_id=:c", c=g.cid)
    _assert_ledger_sound(engine)

    _age(engine, g.account, 29, minutes=60 * 23)
    assert gr.release_due(engine) == 0 and not _released(engine, g.cid)
    _age(engine, g.account, 30, minutes=1)
    assert gr.release_due(engine) == 1
    assert _released(engine, g.cid)

    with engine.begin() as c:
        assert c.execute(text("select count(*) from players where club_id=:c"), {"c": g.cid}).scalar_one() == 0
        ids = [p["id"] for p in gp]
        rows = c.execute(text("select status, club_id from players where id = any(cast(:i as uuid[]))"),
                         {"i": ids}).all()
        assert len(rows) == len(ids) and all(r.status == "system_pool" and r.club_id is None for r in rows)
        assert c.execute(text("select count(*) from player_history where from_club_id=:c and reason='release'"),
                         {"c": g.cid}).scalar_one() == len(ids)
        assert c.execute(text("select count(*) from lineup_members where club_id=:c"), {"c": g.cid}).scalar_one() == 0
        assert c.execute(text("select status from trade_offers where id=:o"), {"o": offer}).scalar_one() == "declined"
        club = c.execute(text("select account_id, released_account_id, name from clubs where id=:c"),
                         {"c": g.cid}).one()
        assert club.account_id is None and str(club.released_account_id) == g.account and club.name == g.name
        audit = c.execute(text("select policy_version, players_released, trades_closed from guest_releases "
                               "where club_id=:c"), {"c": g.cid}).one()
        assert audit.policy_version == "guest-release-v1" and audit.players_released == len(ids)
        assert audit.trades_closed == 1
        # the ledger is kept: nothing of the club's was deleted or rewritten
        assert c.execute(text("select count(*) from journal_entries e join ledger_accounts a on a.id=e.account_id "
                              "where a.club_id=:c"), {"c": g.cid}).scalar_one() == welcome_tx
    w = other.wallet()
    assert w["purse_available"] == 4000 and w["purse_reserved"] == 0
    _assert_ledger_sound(engine)
    # hidden from discovery: search, public profile, and trade offers
    assert g.name not in [h["name"] for h in client.get("/v1/clubs/search", params={"q": g.name[:8]},
                                                       headers=auth(other.tok)).json()]
    assert client.get(f"/v1/clubs/{g.cid}/public", headers=auth(other.tok)).status_code == 404


def test_skip_while_in_a_running_season_then_release_keeps_matches(
        client: TestClient, token: Any, engine: Engine, mk: Any, flag_on: None) -> None:
    g = Guest(client, token)
    gm = g.full()  # joining needs a full account; the account is then marked guest again for the scenario
    owner = mk()
    sid = _create(owner, cap=4).json()["id"]
    members = [owner, gm, mk(), mk()]
    for m in members[1:]:
        assert _post(m, f"/v1/seasons/{sid}/join").status_code == 200
    with engine.begin() as c:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s"), {"s": sid})
    assert start_due(engine) >= 1
    _force_guest(engine, g.account)
    _age(engine, g.account, 31)
    assert gr.release_due(engine) == 0
    assert gr.release_one(engine, uuid.UUID(g.account)) == "skipped"  # asked directly, it still refuses
    with engine.begin() as c:
        assert gr.skip_reasons(c, uuid.UUID(g.cid)) == ["season_in_progress"]
    assert not _released(engine, g.cid)

    fast_forward(engine, uuid.UUID(sid))
    assert _one(engine, "select status from seasons where id=:s", s=sid) == "completed"
    played = _one(engine, "select count(*) from fixtures f join matches m on m.fixture_id=f.id "
                          "where :c in (f.home_club_id, f.away_club_id)", c=g.cid)
    assert played >= 3
    assert gr.release_due(engine) == 1 and _released(engine, g.cid)
    assert _one(engine, "select count(*) from fixtures f join matches m on m.fixture_id=f.id "
                        "where :c in (f.home_club_id, f.away_club_id)", c=g.cid) == played
    table = client.get(f"/v1/seasons/{sid}/standings", headers=auth(owner.tok)).json()
    assert g.name in [row["name"] for row in table] or len(table) == 4
    _assert_ledger_sound(engine)


def test_skip_while_a_bid_holds_escrow_then_release_after_settlement(
        client: TestClient, token: Any, engine: Engine, mk: Any, flag_on: None) -> None:
    g, seller = Guest(client, token), mk()
    gm = g.full()
    aid = _list(client, engine, seller, reserve=100)
    assert gm.bid(aid, 300).status_code == 200
    assert gm.wallet()["purse_reserved"] == 300
    _force_guest(engine, g.account)
    _age(engine, g.account, 31)
    assert gr.release_due(engine) == 0 and not _released(engine, g.cid)
    with engine.begin() as c:
        assert gr.skip_reasons(c, uuid.UUID(g.cid)) == ["active_bid"]
    _end(engine, aid)
    assert _settle(engine, aid) == "sold"
    assert gr.release_due(engine) == 1 and _released(engine, g.cid)
    assert _one(engine, "select count(*) from players where club_id=:c", c=g.cid) == 0
    with engine.begin() as c:
        bal = c.execute(text("select coalesce(sum(balance),0) from ledger_accounts where club_id=:c and "
                             "kind='escrow'"), {"c": g.cid}).scalar_one()
    assert bal == 0
    _assert_ledger_sound(engine)


def test_sweep_is_idempotent(client: TestClient, token: Any, engine: Engine, flag_on: None) -> None:
    g = Guest(client, token)
    _age(engine, g.account, 35)
    assert gr.release_due(engine) == 1
    assert gr.release_due(engine) == 0
    assert gr.release_one(engine, uuid.UUID(g.account)) == "not_due"
    assert _one(engine, "select count(*) from guest_releases where account_id=:a", a=g.account) == 1
    _assert_ledger_sound(engine)


def test_linked_accounts_are_never_released(client: TestClient, token: Any, engine: Engine, flag_on: None) -> None:
    g = Guest(client, token)
    client.get("/v1/me", headers=auth(g.full().tok))
    _age(engine, g.account, 90)
    assert gr.release_one(engine, uuid.UUID(g.account)) == "not_due"
    gr.release_due(engine)
    assert not _released(engine, g.cid)


def test_sign_in_after_release_explains_and_allows_a_new_club(
        client: TestClient, token: Any, engine: Engine, flag_on: None) -> None:
    g = Guest(client, token)
    _age(engine, g.account, 31)
    assert gr.release_due(engine) == 1
    me = g.me()
    assert me["club"] is None and me["status"] == "onboarding"
    n = me["guest_notice"]
    assert n["state"] == "released" and n["club_name"] == g.name and n["released_at"] is not None
    assert client.get("/v1/club/roster", headers=auth(g.tok)).status_code == 404
    # the old name is free again, and a new club starts like any other
    r = client.post("/v1/clubs", json={"name": g.name, "city": "Pune"}, headers=auth(g.tok, "club-key-0002"))
    assert r.status_code == 201, r.text
    assert r.json()["id"] != g.cid
    me = g.me()
    assert me["club"]["id"] == r.json()["id"] and me["guest_notice"] is None
    assert client.get("/v1/wallet", headers=auth(g.tok)).json()["purse_available"] == 4000
    _assert_ledger_sound(engine)


def test_one_failing_release_does_not_stop_the_next(client: TestClient, token: Any, engine: Engine,
                                                     flag_on: None, monkeypatch: pytest.MonkeyPatch) -> None:
    bad, good = Guest(client, token), Guest(client, token)
    _age(engine, bad.account, 41)  # older, so it comes first
    _age(engine, good.account, 40)
    real = gr.release_squad

    def flaky(conn: Any, club_id: uuid.UUID) -> int:
        if str(club_id) == bad.cid:
            raise RuntimeError("boom")
        return real(conn, club_id)
    monkeypatch.setattr(gr, "release_squad", flaky)
    assert gr.release_due(engine) == 1
    assert _released(engine, good.cid) and not _released(engine, bad.cid)
    assert _one(engine, "select count(*) from players where club_id=:c", c=bad.cid) > 0  # rolled back whole
