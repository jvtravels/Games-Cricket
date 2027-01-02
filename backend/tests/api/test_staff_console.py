import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError

from tests.api.conftest import auth


def _account(client: TestClient, engine: Engine, tok: str) -> str:
    client.get("/v1/me", headers=auth(tok))  # creates the account row
    with engine.begin() as c:
        return str(c.execute(text("select id from accounts order by created_at desc limit 1")).scalar_one())


def _setup(engine: Engine, account: str | None, *, flag: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:f where name='staff_console'"), {"f": flag})
        if account:
            c.execute(text("insert into staff_members (account_id, role) values (:a,'viewer') "
                           "on conflict do nothing"), {"a": account})


def test_console_is_hidden_unless_flag_membership_and_mfa(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    sub = uuid.uuid4().hex
    tok_mfa, tok_plain = token(sub, aal="aal2"), token(sub)
    acc = _account(client, engine, tok_plain)
    with engine.begin() as c:
        c.execute(text("delete from staff_members"))
    _setup(engine, None, flag=True)
    assert client.get("/staff/v1/overview", headers=auth(tok_mfa)).status_code == 404  # not a member
    _setup(engine, acc, flag=False)
    assert client.get("/staff/v1/overview", headers=auth(tok_mfa)).status_code == 404  # flag off
    _setup(engine, acc, flag=True)
    assert client.get("/staff/v1/overview", headers=auth(tok_plain)).status_code == 404  # no second factor
    assert client.get("/staff/v1/overview").status_code == 401
    r = client.get("/staff/v1/overview", headers=auth(tok_mfa))
    assert r.status_code == 200, r.text
    assert {"accounts", "clubs", "jobs", "outbox_pending", "flags"} <= set(r.json())
    _setup(engine, acc, flag=False)


def test_reads_are_audited_and_the_audit_log_is_append_only(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    sub = uuid.uuid4().hex
    tok = token(sub, aal="aal2")
    acc = _account(client, engine, tok)
    _setup(engine, acc, flag=True)
    assert client.get("/staff/v1/overview", headers=auth(tok)).status_code == 200
    with engine.begin() as c:
        n = c.execute(text("select count(*) from staff_audit where account_id=:a"), {"a": acc}).scalar_one()
    assert n == 1
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("delete from staff_audit"))
    with pytest.raises(DBAPIError), engine.begin() as c:
        c.execute(text("update staff_audit set action='x'"))
    _setup(engine, acc, flag=False)


def test_denied_attempts_are_audited_and_rate_limited(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    from app.api.staff import READS_PER_MINUTE
    sub = uuid.uuid4().hex
    tok = token(sub, aal="aal2")
    acc = _account(client, engine, tok)
    _setup(engine, None, flag=True)  # flag on, but this account is not staff
    codes = [client.get("/staff/v1/overview", headers=auth(tok)).status_code for _ in range(READS_PER_MINUTE + 1)]
    assert codes[:3] == [404, 404, 404]
    # the limit is a fixed clock-minute window: if the burst crossed a minute boundary, the next burst fills one
    if codes[-1] != 429:
        codes += [client.get("/staff/v1/overview", headers=auth(tok)).status_code for _ in range(READS_PER_MINUTE + 1)]
    assert codes[-1] == 429
    with engine.begin() as c:
        denied = c.execute(text("select count(*) from staff_audit where account_id=:a and action='denied'"),
                           {"a": acc}).scalar_one()
    assert denied >= 3
    _setup(engine, None, flag=False)


def test_operator_grant_and_revoke_need_a_reason_and_are_audited(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    from app.domains.staff import admin
    tok = token(uuid.uuid4().hex, aal="aal2")
    acc = _account(client, engine, tok)
    with engine.begin() as c:
        c.execute(text("update accounts set status='active' where id=:a"), {"a": acc})
    with pytest.raises(ValueError):
        admin.grant(engine, uuid.UUID(acc), " ")
    with pytest.raises(ValueError):
        admin.grant(engine, uuid.uuid4(), "on-call rota")  # unknown account
    assert admin.grant(engine, uuid.UUID(acc), "on-call rota") is True
    assert admin.grant(engine, uuid.UUID(acc), "on-call rota") is False  # already staff, no second row
    _setup(engine, None, flag=True)
    assert client.get("/staff/v1/overview", headers=auth(tok)).status_code == 200
    assert admin.revoke(engine, uuid.UUID(acc), "left the rota") is True
    assert client.get("/staff/v1/overview", headers=auth(tok)).status_code == 404
    with engine.begin() as c:
        acts = [r[0] for r in c.execute(text("select action from staff_audit where account_id=:a order by id"), {"a": acc})]
    assert acts == ["granted viewer: on-call rota", "overview", "revoked: left the rota", "denied"]
    _setup(engine, None, flag=False)


def test_access_check_tells_staff_about_the_second_step_and_hides_from_others(client: TestClient, engine: Engine, token) -> None:  # type: ignore[no-untyped-def]
    sub = uuid.uuid4().hex
    tok_mfa, tok_plain = token(sub, aal="aal2"), token(sub)
    acc = _account(client, engine, tok_plain)
    with engine.begin() as c:
        c.execute(text("delete from staff_members where account_id=:a"), {"a": acc})
    _setup(engine, None, flag=True)
    assert client.get("/staff/v1/access", headers=auth(tok_plain)).status_code == 404  # not a member
    assert client.get("/staff/v1/access").status_code == 401
    _setup(engine, acc, flag=False)
    assert client.get("/staff/v1/access", headers=auth(tok_plain)).status_code == 404  # flag off
    _setup(engine, acc, flag=True)
    r = client.get("/staff/v1/access", headers=auth(tok_plain))
    assert r.status_code == 200, r.text
    assert r.json() == {"role": "viewer", "second_step_done": False}
    assert client.get("/staff/v1/overview", headers=auth(tok_plain)).status_code == 404  # data still needs MFA
    r = client.get("/staff/v1/access", headers=auth(tok_mfa))
    assert r.json() == {"role": "viewer", "second_step_done": True}
    with engine.begin() as c:
        acts = [x for (x,) in c.execute(text("select action from staff_audit where account_id=:a order by at"),
                                        {"a": acc})]
    assert acts.count("access") == 2 and "denied" in acts
    _setup(engine, acc, flag=False)
