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
