"""Weekly scouting trips (scout-v2): criteria, 3 prospects, Coin fee, one Purse signing, ad extra trip."""
import dataclasses
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.config import settings
from app.domains.ads import integrity
from app.domains.ads.rewards import sign as ad_sign
from app.domains.scouting.service import POLICY
from app.domains.wallet.ledger import Entry, balance, ensure_club_accounts, post, system_account
from tests.api.conftest import auth

SECRET = "test-ads-secret"



@pytest.fixture(autouse=True)
def _integrity_relaxed(monkeypatch: pytest.MonkeyPatch) -> None:
    """These tests cover the caps and ledger rules of ads-v1 (and scouting); the integrity rules (adint-v1: account
    age, a played match, minimum watch time) have their own tests in test_ad_integrity.py."""
    monkeypatch.setattr(integrity, "POLICY", dataclasses.replace(
        integrity.POLICY, adult_only=False, min_account_age_hours=0, min_played_matches=0, min_watch_seconds=0))

@pytest.fixture
def flag(engine: Engine):  # type: ignore[no-untyped-def]
    def set_(on: bool, name: str = "scouting") -> None:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=:o where name=:n"), {"o": on, "n": name})
    yield set_
    set_(False)
    set_(False, "ads_rewarded")


class S:
    def __init__(self, client: TestClient, tok: str, cid: str) -> None:
        self.c, self.tok, self.cid = client, tok, cid

    def status(self) -> Any:
        return self.c.get("/v1/scout", headers=auth(self.tok))

    def send(self, criteria: dict[str, Any] | None = None, kind: str = "weekly", key: str | None = None) -> Any:
        return self.c.post("/v1/scout/trips", json={"kind": kind, "criteria": criteria or {}},
                           headers=auth(self.tok, key or uuid.uuid4().hex))

    def sign(self, pid: str, key: str | None = None) -> Any:
        return self.c.post(f"/v1/scout/prospects/{pid}/sign", json={},
                           headers=auth(self.tok, key or uuid.uuid4().hex))

    def wallet(self) -> dict[str, int]:
        w = self.c.get("/v1/wallet", headers=auth(self.tok)).json()
        return {"purse": int(w["purse_available"]), "coins": int(w["coins_available"])}

    def roster(self) -> list[dict[str, Any]]:
        return list(self.c.get("/v1/club/roster", headers=auth(self.tok)).json()["players"])


@pytest.fixture
def s(client: TestClient, token):  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Scout {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return S(client, t, r.json()["id"])


def _fill_roster(engine: Engine, cid: str) -> None:
    with engine.begin() as c:
        n = c.execute(text("select count(*) from players where club_id=:c and status='owned'"), {"c": cid}).scalar_one()
        for i in range(22 - n):
            c.execute(text(
                "insert into players (status,club_id,name,role,batting,bowling,fielding,pace_handling,spin_handling,"
                "power,accuracy,composure,form,rating,potential,age,retire_age) values ('owned',:c,:n,'Anchor',"
                "50,50,50,50,50,50,50,50,0,50,60,25,38)"), {"c": cid, "n": f"Filler {i}"})


def _last_week(engine: Engine, cid: str) -> None:
    with engine.begin() as c:
        c.execute(text("update scout_trips set week_start = week_start - 7, expires_at = expires_at - interval '7 days'"
                       " where club_id=:c"), {"c": cid})


def test_off_by_default(s: S) -> None:
    assert s.status().status_code == 404
    assert s.send().status_code == 404
    assert s.sign(str(uuid.uuid4())).status_code == 404


def test_status_lists_choices_and_one_weekly_trip(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    b = s.status().json()
    assert b["policy_version"] == "scout-v3" and b["fee_coins"] == 20 and b["sign_price_lakh"] == 100
    assert b["weekly_trip_available"] is True and b["trips"] == []
    assert "Spinner" in b["options"]["roles"] and len(b["options"]["regions"]) == 12
    assert b["extra_trip"] == {"enabled": False, "used": False, "unlocked": False, "can_watch": False}
    assert 0 < b["week_ends_in_seconds"] <= 7 * 86400


def test_week_is_the_same_for_everyone_and_ends_monday_utc(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    """scout-v3: one worldwide week, Monday 00:00 UTC on the database clock (no country's local time)."""
    flag(True)
    with engine.begin() as c:
        want = c.execute(text("select ceil(extract(epoch from (date_trunc('week', now() at time zone 'UTC') "
                              "+ interval '7 days') at time zone 'UTC' - now()))::int")).scalar_one()
    got = s.status().json()["week_ends_in_seconds"]
    assert abs(got - want) <= 5, (got, want)


def test_trip_charges_coins_and_finds_three_young_prospects(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    before = s.wallet()
    r = s.send()
    assert r.status_code == 201, r.text
    trip = r.json()["trip"]
    after = s.wallet()
    assert after["coins"] == before["coins"] - POLICY.fee_coins and after["purse"] == before["purse"]
    assert len(trip["prospects"]) == 3 and trip["open"] is True and trip["kind"] == "weekly"
    for p in trip["prospects"]:
        assert 17 <= p["age"] <= 20 and 50 <= p["rating"] <= 62
        assert p["potential_high"] - p["potential_low"] == POLICY.range_width and p["potential_low"] >= p["rating"]
        assert "potential" not in p and "prospect" not in p
    with engine.begin() as c:  # the private ceiling sits inside each disclosed range
        rows = c.execute(text("select prospect, potential_low lo, potential_high hi from scout_prospects p "
                              "join scout_trips t on t.id=p.trip_id where t.club_id=:c"), {"c": s.cid}).all()
        src = c.execute(text("select count(*) from journal_tx where source='scout' and reason='scout trip'")
                        ).scalar_one()
    assert len(rows) == 3 and all(x.lo <= x.prospect["potential"] <= x.hi for x in rows) and src >= 1
    assert s.status().json()["trips"][0]["id"] == trip["id"]  # refreshing shows the same trip, no reroll


def test_only_one_weekly_trip_then_next_week_opens(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    assert s.send().status_code == 201
    coins = s.wallet()["coins"]
    r = s.send()
    assert r.status_code == 409 and r.json()["code"] == "SCOUT_LIMIT" and s.wallet()["coins"] == coins
    assert s.status().json()["weekly_trip_available"] is False
    _last_week(engine, s.cid)
    assert s.status().json()["trips"] == [] and s.send().status_code == 201


@pytest.mark.parametrize("crit", [
    {"role": "Spinner", "bowling_style": "left_arm_wrist"},
    {"role": "Fast bowler", "batting_hand": "left", "region": "Ironvale"},
    {"bowling_style": "off_spin"},
    {"role": "Wicketkeeper", "region": "Amber Delta", "focus": "raw"},
    {"role": "Opener", "focus": "ready"},
])
def test_criteria_are_honoured_and_stay_true_after_signing(  # type: ignore[no-untyped-def]
        s: S, flag, engine: Engine, crit: dict[str, str]) -> None:
    flag(True)
    r = s.send(crit)
    assert r.status_code == 201, r.text
    trip = r.json()["trip"]
    hand = {"left": "Left-handed", "right": "Right-handed"}
    for p in trip["prospects"]:
        if "role" in crit:
            assert p["role"] == crit["role"]
        if "region" in crit:
            assert p["region"] == crit["region"]
        if "batting_hand" in crit:
            assert p["batting_hand"] == hand[crit["batting_hand"]]
        if crit.get("focus") == "ready":
            assert p["rating"] >= 56
        if crit.get("focus") == "raw":
            assert p["rating"] <= 55
    pid = trip["prospects"][0]["id"]
    assert s.sign(pid).status_code == 200
    with engine.begin() as c:  # the real player row's generated columns agree with what was promised
        row = c.execute(text("select bat_hand, bowl_style, role from players where id=:i"), {"i": pid}).one()
    if "batting_hand" in crit:
        assert row.bat_hand == crit["batting_hand"]
    if "bowling_style" in crit:
        assert row.bowl_style == crit["bowling_style"]
    if "role" in crit:
        assert row.role == crit["role"]


@pytest.mark.parametrize("crit", [
    {"role": "Goalkeeper"}, {"region": "Mumbai"}, {"batting_hand": "both"}, {"bowling_style": "chinaman"},
    {"focus": "cheap"}, {"role": "Opener", "bowling_style": "leg_spin"},
])
def test_bad_criteria_are_rejected_without_charge(s: S, flag, crit: dict[str, str]) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    coins = s.wallet()["coins"]
    r = s.send(crit)
    assert r.status_code == 422 and s.wallet()["coins"] == coins
    assert s.status().json()["weekly_trip_available"] is True


def test_unknown_field_rejected(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    assert s.send({"rating": 90}).status_code == 422


def test_sign_one_pays_purse_and_adds_player(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    trip = s.send().json()["trip"]
    before, n = s.wallet(), len(s.roster())
    first, second = trip["prospects"][0], trip["prospects"][1]
    r = s.sign(first["id"])
    assert r.status_code == 200 and r.json()["player_id"] == first["id"]
    assert s.wallet()["purse"] == before["purse"] - POLICY.sign_price_lakh
    assert s.wallet()["coins"] == before["coins"]
    players = s.roster()
    assert len(players) == n + 1 and any(p["id"] == first["id"] for p in players)
    r2 = s.sign(second["id"])
    assert r2.status_code == 409 and r2.json()["code"] == "SCOUT_CLOSED"
    t = s.status().json()["trips"][0]
    assert t["open"] is False and t["signed_prospect_id"] == first["id"]
    with engine.begin() as c:
        bad = c.execute(text("select count(*) from (select tx_id from journal_entries group by tx_id "
                             "having sum(delta) <> 0) x")).scalar_one()
        hist = c.execute(text("select count(*) from player_history where player_id=:p and reason='scout_sign'"),
                         {"p": first["id"]}).scalar_one()
    assert bad == 0 and hist == 1


def test_same_key_replays_once(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    k = uuid.uuid4().hex
    a, b = s.send(key=k), s.send(key=k)
    assert a.status_code == 201 and b.status_code == 201 and a.json() == b.json()
    pid = a.json()["trip"]["prospects"][0]["id"]
    purse = s.wallet()["purse"]
    k2 = uuid.uuid4().hex
    assert s.sign(pid, k2).status_code == 200 and s.sign(pid, k2).status_code == 200
    assert s.wallet()["purse"] == purse - POLICY.sign_price_lakh


def test_concurrent_signings_sign_once(s: S, flag) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    ids = [p["id"] for p in s.send().json()["trip"]["prospects"]]
    n = len(s.roster())
    with ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(lambda i: s.sign(ids[i % 3]).status_code, range(6)))
    assert codes.count(200) == 1 and codes.count(409) == 5 and len(s.roster()) == n + 1


def test_expired_report_cannot_be_signed(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    pid = s.send().json()["trip"]["prospects"][0]["id"]
    with engine.begin() as c:
        c.execute(text("update scout_trips set expires_at = now() - interval '1 second' where club_id=:c"),
                  {"c": s.cid})
    r = s.sign(pid)
    assert r.status_code == 409 and r.json()["code"] == "SCOUT_EXPIRED"


def test_full_roster_blocks_signing_without_charge(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    pid = s.send().json()["trip"]["prospects"][0]["id"]
    _fill_roster(engine, s.cid)
    purse = s.wallet()["purse"]
    r = s.sign(pid)
    assert r.status_code == 409 and r.json()["code"] == "NO_SLOT" and s.wallet()["purse"] == purse


def test_not_enough_coins_sends_nothing(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    with engine.begin() as c:  # spend every Coin through a balanced ledger burn so the club has none left
        accts = ensure_club_accounts(c, uuid.UUID(s.cid))
        left = balance(c, accts[("coins", "available")])
        sink = system_account(c, "test_burn", "coins", "burn")
        post(c, business_key=f"test-drain:{s.cid}", currency="coins", source="test", reason="test", actor="system",
             ref=s.cid, entries=[Entry(accts[("coins", "available")], -left), Entry(sink, left)])
    r = s.send()
    assert r.status_code == 409 and r.json()["code"] == "INSUFFICIENT_FUNDS"
    assert s.status().json()["trips"] == []


def test_other_club_cannot_sign_my_prospect(s: S, flag, client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    pid = s.send().json()["trip"]["prospects"][0]["id"]
    t = token()
    client.post("/v1/clubs", json={"name": f"Rival {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                headers=auth(t, "club-key-0001"))
    assert S(client, t, "").sign(pid).status_code == 404


# --- extra trip unlocked by a rewarded video ------------------------------------------------------------

def _video(s: S, monkeypatch: pytest.MonkeyPatch) -> Any:
    monkeypatch.setattr(settings, "ads_callback_secret", SECRET)
    o = s.c.post("/v1/ads/offers", json={"currency": "scout_trip", "placement": "scout"},
                 headers=auth(s.tok, uuid.uuid4().hex))
    if o.status_code != 201:
        return o
    oid, txn = o.json()["offer_id"], uuid.uuid4().hex
    return s.c.post("/v1/ads/callback", json={"offer_id": oid, "provider_txn": txn,
                                              "signature": ad_sign(SECRET, oid, txn)})


def test_extra_trip_needs_ads_flag(s: S, flag, monkeypatch: pytest.MonkeyPatch) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    assert s.send(kind="ad").status_code == 404
    assert _video(s, monkeypatch).status_code == 404


def test_extra_trip_only_after_verified_video(s: S, flag, monkeypatch: pytest.MonkeyPatch) -> None:  # type: ignore[no-untyped-def]
    flag(True)
    flag(True, "ads_rewarded")
    r = s.send(kind="ad")
    assert r.status_code == 409 and r.json()["code"] == "SCOUT_LIMIT"
    assert s.status().json()["extra_trip"]["can_watch"] is True
    before = s.wallet()
    g = _video(s, monkeypatch)
    assert g.status_code == 200 and g.json()["granted"] is True
    assert s.wallet() == before  # the video grants a trip, not money
    ex = s.status().json()["extra_trip"]
    assert ex["unlocked"] is True and ex["can_watch"] is False
    t = s.send({"role": "Spinner"}, kind="ad")
    assert t.status_code == 201 and t.json()["trip"]["fee_coins"] == 0 and s.wallet() == before
    ex = s.status().json()["extra_trip"]
    assert ex == {"enabled": True, "used": True, "unlocked": False, "can_watch": False}
    assert s.send(kind="ad").status_code == 409  # one extra trip per week
    assert s.send().status_code == 201  # the paid weekly trip is separate


def test_second_video_same_week_is_refused(s: S, flag, engine: Engine,  # type: ignore[no-untyped-def]
                                           monkeypatch: pytest.MonkeyPatch) -> None:
    flag(True)
    flag(True, "ads_rewarded")
    assert _video(s, monkeypatch).status_code == 200
    with engine.begin() as c:  # step past the ads minimum gap so only the weekly rule can refuse
        c.execute(text("update ad_offers set granted_at = granted_at - interval '2 minutes' where club_id=:c"),
                  {"c": s.cid})
    assert s.send(kind="ad").status_code == 201
    r = _video(s, monkeypatch)
    assert r.status_code == 409 and r.json()["code"] == "RATE_LIMITED"


# ---- Scouting replaces "New talent" auctions (founder decision 2027-01-01) ----------------------
def _release(s: S, pid: str) -> Any:
    return s.c.post(f"/v1/club/players/{pid}/release", json={"confirm": True}, headers=auth(s.tok, uuid.uuid4().hex))


def _open_system(engine: Engine) -> int:
    with engine.begin() as c:
        return int(c.execute(text("select count(*) from auctions where kind='system' and status='open'")).scalar_one())


def test_flag_off_keeps_new_talent_and_release_to_pool(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.db import run_in_transaction
    from app.domains.market import feeder
    flag(False)
    with engine.begin() as c:
        c.execute(text("delete from market_cycles"))
    assert run_in_transaction(engine, feeder.feed_system_lots)["policy"] == feeder.POLICY
    pid = s.roster()[-1]["id"]
    assert _release(s, pid).status_code == 200
    with engine.begin() as c:
        assert c.execute(text("select status from players where id=:p"), {"p": pid}).scalar_one() == "system_pool"


def test_scouting_on_stops_new_talent_and_released_players_leave(s: S, flag, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    from app.db import run_in_transaction
    from app.domains.market import feeder
    flag(False)
    with engine.begin() as c:
        c.execute(text("delete from market_cycles"))
    run_in_transaction(engine, feeder.feed_system_lots)  # some New talent already listed before the switch
    listed_before = _open_system(engine)
    with engine.begin() as c:  # an unlisted player waiting in the pool
        idle = c.execute(text(
            "insert into players (status,name,role,batting,bowling,fielding,pace_handling,spin_handling,power,"
            "accuracy,composure,form,rating,potential,age,retire_age) values ('system_pool','Idle Pool','Anchor',"
            "50,50,50,50,50,50,50,50,0,50,60,25,38) returning id")).scalar_one()
    flag(True)
    with engine.begin() as c:
        c.execute(text("delete from market_cycles"))
    r = run_in_transaction(engine, feeder.feed_system_lots)
    assert r["issued"] == 0 and r["policy"] == feeder.POLICY_SCOUT_ONLY
    assert _open_system(engine) == listed_before  # lots already listed run to their end
    with engine.begin() as c:
        assert c.execute(text("select status from players where id=:p"), {"p": idle}).scalar_one() == "released"
        assert c.execute(text("select count(*) from player_history where player_id=:p and reason='new_talent_off'"),
                         {"p": idle}).scalar_one() == 1
        assert c.execute(text("select count(*) from players p where status='system_pool' and not exists (select 1 "
                              "from auctions a where a.player_id=p.id and a.status in ('open','pending'))")).scalar_one() == 0
    assert run_in_transaction(engine, lambda c: feeder.seed_initial_lots(c, 500))["added"] == 0
    pid = s.roster()[-1]["id"]
    assert _release(s, pid).status_code == 200  # a released player leaves the game, he is not re-auctioned
    with engine.begin() as c:
        row = c.execute(text("select status, club_id from players where id=:p"), {"p": pid}).one()
        assert row.status == "released" and row.club_id is None
        assert c.execute(text("select to_status from player_history where player_id=:p and reason='release'"),
                         {"p": pid}).scalar_one() == "released"
