"""Screen 48 support reports (founder decision 2027-01-01): an in-app report stored on the server and
shown in the staff console. No feature flag: players can always report. Staff routes stay behind the
staff_console flag, membership and MFA, and answer not-found to everyone else."""
import logging
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from tests.api.conftest import auth

MSG = "The scorecard froze after the 12th over and did not refresh."


def _club(client: TestClient, tok: str) -> str:
    r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(tok, f"club-{uuid.uuid4().hex[:12]}"))
    assert r.status_code == 201, r.text
    return str(r.json()["id"])


def _account(engine: Engine, client: TestClient, tok: str) -> str:
    r = client.get("/v1/me", headers=auth(tok))
    assert r.status_code == 200, r.text
    return str(r.json()["account_id"])


def _report(client: TestClient, tok: str, body: dict[str, Any] | None = None, key: str | None = None) -> Any:
    return client.post("/v1/support/reports", json=body or {"category": "bug", "message": MSG},
                       headers=auth(tok, key or uuid.uuid4().hex))


def _staff(engine: Engine, account: str | None, *, flag: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:f where name='staff_console'"), {"f": flag})
        if account:
            c.execute(text("insert into staff_members (account_id, role) values (:a,'viewer') on conflict do nothing"),
                      {"a": account})


def test_create_and_list_mine_without_any_flag(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    with engine.begin() as c:  # every flag off, as on a fresh deploy; restored afterwards
        was = [n for (n,) in c.execute(text("select name from feature_flags where enabled"))]
        c.execute(text("update feature_flags set enabled=false"))
    try:
        _create_and_list(client, engine, token)
    finally:
        with engine.begin() as c:
            c.execute(text("update feature_flags set enabled=true where name = any(:n)"), {"n": was})


def _create_and_list(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    tok = token()
    club = _club(client, tok)
    r = _report(client, tok, {"category": "bug", "message": f"  {MSG}  "})
    assert r.status_code == 201, r.text
    out = r.json()
    assert out["status"] == "open" and out["category"] == "bug" and out["message"] == MSG  # trimmed
    assert out["resolved_at"] is None and out["created_at"]
    with engine.connect() as c:
        row = c.execute(text("select club_id from support_reports where id=:i"), {"i": out["id"]}).one()
    assert str(row.club_id) == club  # from the server, never from the client
    mine = client.get("/v1/support/reports/mine", headers=auth(tok))
    assert mine.status_code == 200, mine.text
    assert [x["id"] for x in mine.json()["items"]] == [out["id"]]


def test_a_player_without_a_club_can_report(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    tok = token()
    r = _report(client, tok, {"category": "account", "message": "I cannot finish creating my club."})
    assert r.status_code == 201, r.text
    with engine.connect() as c:
        assert c.execute(text("select club_id from support_reports where id=:i"), {"i": r.json()["id"]}).scalar() is None


@pytest.mark.parametrize("body", [
    {"category": "bug", "message": "too short"},
    {"category": "bug", "message": "          short     "},  # 5 characters once trimmed
    {"category": "bug", "message": "x" * 2001},
    {"category": "refund_me", "message": MSG},
    {"category": "bug", "message": "bad\x00byte in the message text"},
    {"category": "bug", "message": MSG, "email": "someone@example.test"},  # unknown field
])
def test_validation(client: TestClient, token, body: dict[str, Any]) -> None:  # type: ignore[no-untyped-def]
    r = _report(client, token(), body)
    assert r.status_code == 422, r.text
    assert r.json()["code"] == "INVALID"


def test_idempotency_key_is_required_and_replays(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    tok = token()
    r = client.post("/v1/support/reports", json={"category": "bug", "message": MSG}, headers=auth(tok))
    assert r.status_code == 422 and r.json()["code"] == "INVALID"
    a = _report(client, tok, key="support-key-0001")
    b = _report(client, tok, key="support-key-0001")
    assert a.status_code == b.status_code == 201
    assert a.json() == b.json() and b.headers["Idempotent-Replayed"] == "true"
    acc = _account(engine, client, tok)
    with engine.connect() as c:
        assert c.execute(text("select count(*) from support_reports where account_id=:a"), {"a": acc}).scalar_one() == 1
    other = _report(client, tok, {"category": "other", "message": MSG}, key="support-key-0001")
    assert other.status_code == 409 and other.json()["code"] == "IDEMPOTENCY_KEY_REUSED"


def test_rate_limit_per_hour_and_per_day(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    from app.domains.support import service
    tok = token()
    codes = [_report(client, tok).status_code for _ in range(service.PER_HOUR + 1)]
    assert codes == [201] * service.PER_HOUR + [429]
    r = _report(client, tok)
    assert r.json()["code"] == "RATE_LIMITED" and r.json()["details"]["retry_after_s"] > 0
    # Another player is not affected.
    assert _report(client, token()).status_code == 201
    # Day cap: move the hour's reports back in time, then fill the rest of the day.
    acc = _account(engine, client, tok)
    with engine.begin() as c:
        c.execute(text("update support_reports set created_at=now() - interval '2 hours' where account_id=:a"), {"a": acc})
        c.execute(text("insert into support_reports (account_id, category, message, created_at) "
                       "select :a, 'bug', :m, now() - interval '3 hours' from generate_series(1, :n)"),
                  {"a": acc, "m": MSG, "n": service.PER_DAY - service.PER_HOUR})
    r = _report(client, tok)
    assert r.status_code == 429 and r.json()["code"] == "RATE_LIMITED"
    with engine.begin() as c:
        c.execute(text("update support_reports set created_at=now() - interval '25 hours' where account_id=:a"), {"a": acc})
    assert _report(client, tok).status_code == 201


def test_reports_are_isolated_between_players(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    alice, bob = token(), token()
    _club(client, alice)
    _club(client, bob)
    a = _report(client, alice, {"category": "bug", "message": "Alice private report text here."}).json()
    b = _report(client, bob, {"category": "other", "message": "Bob private report text here."}).json()
    mine_a = client.get("/v1/support/reports/mine", headers=auth(alice)).json()["items"]
    mine_b = client.get("/v1/support/reports/mine", headers=auth(bob)).json()["items"]
    assert [x["id"] for x in mine_a] == [a["id"]]
    assert [x["id"] for x in mine_b] == [b["id"]]
    assert "Bob" not in str(mine_a) and "Alice" not in str(mine_b)
    # No route reads a single report by id for players.
    assert client.get(f"/v1/support/reports/{b['id']}", headers=auth(alice)).status_code in (404, 405)
    assert client.get("/v1/support/reports/mine").status_code == 401


def test_subject_references_are_checked(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    me, other = token(), token()
    mine = _club(client, me)
    theirs = _club(client, other)
    ok = _report(client, me, {"category": "player_conduct", "message": "Offensive club name and chat.",
                               "subject_club_id": theirs})
    assert ok.status_code == 201, ok.text
    assert ok.json()["subject_club_id"] == theirs
    self_r = _report(client, me, {"category": "player_conduct", "message": "Reporting my own club here.",
                                   "subject_club_id": mine})
    assert self_r.status_code == 422 and self_r.json()["code"] == "INVALID"
    ghost = _report(client, me, {"category": "player_conduct", "message": "A club that does not exist.",
                                  "subject_club_id": str(uuid.uuid4())})
    assert ghost.status_code == 422 and ghost.json()["code"] == "INVALID"
    fx = _report(client, me, {"category": "bug", "message": "This match never started at all.",
                               "fixture_id": str(uuid.uuid4())})
    assert fx.status_code == 422 and fx.json()["code"] == "INVALID"


def test_database_enforces_the_invariants(engine: Engine, client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    acc = _account(engine, client, token())
    bad = [
        ("insert into support_reports (account_id, category, message) values (:a, 'bug', 'short')", {}),
        ("insert into support_reports (account_id, category, message) values (:a, 'nope', :m)", {"m": MSG}),
        ("insert into support_reports (account_id, category, message, status) values (:a, 'bug', :m, 'resolved')",
         {"m": MSG}),  # resolved needs resolved_at and resolved_by
        ("insert into support_reports (account_id, category, message, status) values (:a, 'bug', :m, 'closed')",
         {"m": MSG}),
        ("insert into support_reports (account_id, category, message) values (:a, 'bug', :m)", {"m": " " + MSG}),
    ]
    for sql, p in bad:
        with pytest.raises(DBAPIError), engine.begin() as c:
            c.execute(text(sql), {"a": acc, **p})


def test_staff_list_and_resolve(client: TestClient, engine: Engine, token, caplog) -> None:  # type: ignore[no-untyped-def]
    player = token()
    _club(client, player)
    secret = "Staff-only secret text: the toss screen stayed blank."
    rep = _report(client, player, {"category": "bug", "message": secret}).json()
    staff_tok = token(uuid.uuid4().hex, aal="aal2")
    staff_acc = _account(engine, client, staff_tok)
    _staff(engine, staff_acc, flag=True)
    try:
        with caplog.at_level(logging.DEBUG):
            r = client.get("/staff/v1/support/reports", headers=auth(staff_tok))
            assert r.status_code == 200, r.text
            items = r.json()["items"]
            row = next(x for x in items if x["id"] == rep["id"])
            assert row["message"] == secret and row["status"] == "open" and row["club_id"]
            assert "email" not in row and "auth_subject" not in row
            done = client.post(f"/staff/v1/support/reports/{rep['id']}/resolve", headers=auth(staff_tok))
            assert done.status_code == 200, done.text
            assert done.json()["status"] == "resolved" and done.json()["resolved_at"]
            again = client.post(f"/staff/v1/support/reports/{rep['id']}/resolve", headers=auth(staff_tok))
            assert again.status_code == 200 and again.json()["resolved_at"] == done.json()["resolved_at"]
            missing = client.post(f"/staff/v1/support/reports/{uuid.uuid4()}/resolve", headers=auth(staff_tok))
            assert missing.status_code == 404
        assert secret not in caplog.text
        open_ids = [x["id"] for x in client.get("/staff/v1/support/reports", headers=auth(staff_tok)).json()["items"]]
        assert rep["id"] not in open_ids
        mine = client.get("/v1/support/reports/mine", headers=auth(player)).json()["items"]
        assert mine[0]["status"] == "resolved"
        with engine.connect() as c:
            row2 = c.execute(text("select resolved_by from support_reports where id=:i"), {"i": rep["id"]}).one()
            acts = [a for (a,) in c.execute(text("select action from staff_audit where account_id=:a order by id"),
                                            {"a": staff_acc})]
        assert str(row2.resolved_by) == staff_acc
        assert acts[:2] == ["support_list", f"support_resolve {rep['id']}"]
    finally:
        _staff(engine, None, flag=False)


def test_staff_routes_are_not_found_for_everyone_else(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    player = token()
    rep = _report(client, player).json()
    plain = token(uuid.uuid4().hex, aal="aal2")
    _account(engine, client, plain)
    member_tok_plain_sub = uuid.uuid4().hex
    member_mfa, member_nomfa = token(member_tok_plain_sub, aal="aal2"), token(member_tok_plain_sub)
    member = _account(engine, client, member_mfa)
    _staff(engine, member, flag=False)
    try:
        for tok in (player, plain, member_mfa):  # flag off: nobody gets in
            assert client.get("/staff/v1/support/reports", headers=auth(tok)).status_code == 404
            assert client.post(f"/staff/v1/support/reports/{rep['id']}/resolve", headers=auth(tok)).status_code == 404
        _staff(engine, None, flag=True)
        for tok in (player, plain, member_nomfa):  # flag on: not staff, or no second factor
            assert client.get("/staff/v1/support/reports", headers=auth(tok)).status_code == 404
            assert client.post(f"/staff/v1/support/reports/{rep['id']}/resolve", headers=auth(tok)).status_code == 404
        assert client.get("/staff/v1/support/reports").status_code == 401
        with engine.connect() as c:
            assert c.execute(text("select status from support_reports where id=:i"), {"i": rep["id"]}).scalar_one() == "open"
    finally:
        _staff(engine, None, flag=False)


def test_export_includes_reports_and_purge_removes_them(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    from app.domains.accounts import privacy
    tok = token()
    _club(client, tok)
    rep = _report(client, tok).json()
    exp = client.get("/v1/me/export", headers=auth(tok)).json()
    assert [x["id"] for x in exp["support_reports"]] == [rep["id"]]
    acc = _account(engine, client, tok)
    with engine.begin() as c:
        c.execute(text("update accounts set status='deleting', deletion_requested_at=now(), "
                       "deletion_purge_at=now() - interval '1 minute' where id=:a"), {"a": acc})
        assert privacy._purge_one(c, uuid.UUID(acc)) == 1
        assert c.execute(text("select count(*) from support_reports where account_id=:a"), {"a": acc}).scalar_one() == 0
