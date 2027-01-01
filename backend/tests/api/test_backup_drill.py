# ruff: noqa: F811
"""Runs the real backup and restore drill (pg_dump -> pg_restore -> checks -> drop) against the test
database. Needs pg_dump/pg_restore at least as new as the server; skips with the reason otherwise."""
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from dev.backup_drill import find_pg_bin, ledger_checks, run_drill, tool_major
from tests.api.test_auctions import _list
from tests.api.test_settlement import _end, _settle, mk  # noqa: F401  (mk is a pytest fixture)
from tests.conftest import URL


def _tools_or_skip(engine: Engine) -> str:
    try:
        bindir = find_pg_bin(None)
    except FileNotFoundError as exc:
        pytest.skip(f"backup drill not run: {exc}")
    with engine.connect() as c:
        server = int(c.execute(text("show server_version_num")).scalar_one()) // 10000
    have = tool_major(bindir)
    if have < server:
        pytest.skip(f"backup drill not run: pg_dump {have} is older than the server ({server}); "
                    "set BOUNDARY_PG_BIN to a matching client")
    return bindir


def test_drill_restores_an_identical_sound_copy_and_drops_it(
        client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    bindir = _tools_or_skip(engine)
    # Real money flows: an open auction with escrow held, a sold auction (fee burn), welcome mints.
    s, s2, a, b = mk(), mk(), mk(), mk()
    held = _list(client, engine, s, reserve=100)
    assert a.bid(held, 250).status_code == 200
    sold = _list(client, engine, s2, reserve=100)
    assert b.bid(sold, 300).status_code == 200
    _end(engine, sold)
    assert _settle(engine, sold) == "sold"

    with engine.connect() as c:
        assert all(v == 0 for _, v in ledger_checks(c)), "source ledger must be sound first"

    target = f"drill_test_{uuid.uuid4().int % 10**12:012d}"
    assert URL is not None
    report = run_drill(URL, target, None, bindir=bindir, keep_target=False)
    assert report.passed, report.render()
    assert report.head_ok and report.count_diffs == []
    assert report.tables >= 30 and report.rows > 0
    assert dict(report.ledger)["escrow_not_matching_holds"] == 0
    with engine.connect() as c:
        assert c.execute(text("select count(*) from pg_database where datname=:d"),
                         {"d": target}).scalar_one() == 0, "the scratch database must be dropped"


def test_drill_refuses_an_existing_database(engine: Engine) -> None:
    bindir = _tools_or_skip(engine)
    target = f"drill_test_{uuid.uuid4().int % 10**12:012d}"
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as c:
        c.execute(text(f'create database "{target}"'))
    try:
        assert URL is not None
        report = run_drill(URL, target, None, bindir=bindir, keep_target=False)
        assert not report.passed and "already exists" in report.render()
        with engine.connect() as c:  # refused, so it must NOT have dropped someone else's database
            assert c.execute(text("select count(*) from pg_database where datname=:d"),
                             {"d": target}).scalar_one() == 1
    finally:
        with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as c:
            c.execute(text(f'drop database if exists "{target}"'))
