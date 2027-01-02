"""LOCAL/CI ONLY: seed two clubs and two peer auctions for the browser e2e suite.

  ENVIRONMENT=local DATABASE_URL=... API_URL=http://127.0.0.1:8000 python -m dev.e2e_seed out.json

Refuses to run outside ENVIRONMENT=local|test. Uses the dev token signer, never real accounts."""
import json
import os
import sys
import uuid
from collections.abc import Callable

import httpx
from sqlalchemy import Engine, text

from app.config import settings
from app.db import make_engine
from dev.devkeys import make_token


def _live_fixture(eng: Engine, call: Callable[..., httpx.Response], alice: str, run: str,
                  playbook: bool = False) -> str:
    """Start a 4-club season with alice in it and put one of her fixtures live. Local/test only: it turns the
    live_matches and pitch_reports flags on in THIS database; the code defaults stay off. With `playbook`,
    the playbooks flag is also turned on here and alice saves a default playbook before kick-off."""
    from app.domains.leagues.schedule import start_due
    from app.domains.leagues.season_run import play_due

    with eng.begin() as c:
        c.execute(text("update feature_flags set enabled=true where name in ('live_matches','pitch_reports')"))
    r = call(alice, "POST", "/leagues", json={"name": f"E2E League {run}", "visibility": "public", "capacity": 4,
                                              "timezone": "Asia/Kolkata", "start_minute": 1200})
    assert r.status_code in (200, 201), r.text
    sid = r.json()["id"]
    for i in range(3):
        t = make_token(f"e2e-peer-{i}-{run}")
        assert call(t, "POST", "/clubs", json={"name": f"E2E Peer {i} {run}", "city": "Pune"}).status_code == 201
        assert call(t, "POST", f"/seasons/{sid}/join").status_code == 200
    if playbook:
        with eng.begin() as c:
            c.execute(text("update feature_flags set enabled=true where name='playbooks'"))
        r = call(alice, "POST", "/club/playbooks", json={"name": "E2E house style", "rules": [
            {"when": "powerplay", "do": "bat_attack"}, {"when": "scoring_fast", "at": 9, "do": "bowl_defend"},
            {"when": "weak_vs_spin", "do": "bowl_spin"}, {"when": "early_wickets", "at": 3, "do": "bat_safe"}]})
        assert r.status_code == 201, r.text
    with eng.begin() as c:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s"), {"s": sid})
    assert start_due(eng) >= 1
    with eng.begin() as c:
        f = c.execute(text("select f.id from fixtures f join clubs k on k.id in (f.home_club_id, f.away_club_id) "
                           "where f.season_id=:s and f.stage='league' and k.name=:n order by f.scheduled_at, f.id limit 1"),
                      {"s": sid, "n": f"E2E Alice {run}"}).scalar_one()
        c.execute(text("update fixtures set scheduled_at = now() - interval '1 second' where id=:f"), {"f": f})
    play_due(eng)
    return str(f)


def main() -> None:
    if settings.environment not in ("local", "test"):
        sys.exit("dev.e2e_seed refuses to run outside ENVIRONMENT=local|test")
    out = sys.argv[1] if len(sys.argv) > 1 else "e2e-seed.json"
    h = httpx.Client(base_url=os.environ.get("API_URL", "http://127.0.0.1:8000") + "/v1", timeout=30)

    def call(tok: str, method: str, path: str, **kw: object) -> httpx.Response:
        return h.request(method, path, headers={"Authorization": f"Bearer {tok}", "Idempotency-Key": uuid.uuid4().hex}, **kw)  # type: ignore[arg-type]

    run = uuid.uuid4().hex[:6]
    alice, bob = make_token(f"e2e-alice-{run}"), make_token(f"e2e-bob-{run}")
    club_ids: dict[str, str] = {}
    for tok, name in ((alice, f"E2E Alice {run}"), (bob, f"E2E Bob {run}")):
        r = call(tok, "POST", "/clubs", json={"name": name, "city": "Pune"})
        assert r.status_code == 201, r.text
        club_ids[name] = r.json()["id"]
    eng = make_engine(os.environ["DATABASE_URL"])
    with eng.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id in "
                       "(select id from clubs where name like :n)"), {"n": f"E2E % {run}"})
    roster = call(bob, "GET", "/club/roster").json()["players"]
    ids: list[str] = []
    used: set[str] = set()
    extras: list[dict[str, int]] = [{}, {"buy_now_lakh": 140}]
    # weakest first; a player whose sale would leave the squad unbalanced (ROSTER_INVALID) is skipped
    for pl in reversed(roster):
        if len(ids) == len(extras):
            break
        r = call(bob, "POST", "/market/auctions",
                 json={"player_id": pl["id"], "reserve_lakh": 100, "duration_hours": 2, **extras[len(ids)]})
        if r.status_code == 409:
            continue
        assert r.status_code == 201, r.text
        ids.append(r.json()["id"])
        used.add(pl["id"])
    assert len(ids) == len(extras), "no two sellable players in the seeded squad"
    # An incoming trade offer for alice (bob gives his weakest player still free, wants alice's weakest) and an open league.
    a_roster = call(alice, "GET", "/club/roster").json()["players"]
    give = None
    for pl in reversed(roster):
        if pl["id"] in used:
            continue
        r = call(bob, "POST", "/trades", json={"to_club_id": club_ids[f"E2E Alice {run}"], "give_player_ids": [pl["id"]],
                                               "get_player_ids": [a_roster[-1]["id"]], "topup_lakh": 0})
        if r.status_code == 409:
            continue
        assert r.status_code == 201, r.text
        give = pl
        break
    assert give is not None, "no tradeable player in the seeded squad"
    r = call(bob, "POST", "/leagues", json={"name": f"E2E Open League {run}", "visibility": "public", "capacity": 4,
                                            "timezone": "Asia/Kolkata", "start_minute": 1200})
    assert r.status_code in (200, 201), r.text
    seed: dict[str, object] = {"alice_token": alice, "alice_club": f"E2E Alice {run}", "bid_auction": ids[0], "buy_auction": ids[1],
                            "trade_give": give["name"], "league_name": f"E2E Open League {run}",
                            "bob_club_id": club_ids[f"E2E Bob {run}"]}
    if "--scouting" in sys.argv:  # THIS local/test database only; the code default stays off
        with eng.begin() as c:
            c.execute(text("update feature_flags set enabled=true where name='scouting'"))
        seed["scouting"] = True
    if "--live" in sys.argv:
        seed["live_fixture"] = _live_fixture(eng, call, alice, run, playbook="--playbook" in sys.argv)
        seed["playbook"] = "--playbook" in sys.argv
    with open(out, "w") as f:
        json.dump(seed, f)
    print("seeded", run)


if __name__ == "__main__":
    main()
