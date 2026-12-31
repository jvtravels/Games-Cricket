"""Integration tests need a real PostgreSQL (set BOUNDARY_TEST_DATABASE_URL). Skipped otherwise;
a skip is NOT a pass and CI must provide the database."""
import os
from collections.abc import Iterator

import pytest
from alembic.config import Config
from sqlalchemy import Engine, text

from alembic import command
from app.db import make_engine

URL = os.environ.get("BOUNDARY_TEST_DATABASE_URL")


@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    if not URL:
        if os.environ.get("CI"):
            pytest.fail("BOUNDARY_TEST_DATABASE_URL is required in CI; integration tests must not skip")
        pytest.skip("BOUNDARY_TEST_DATABASE_URL not set")
    eng = make_engine(URL)
    with eng.begin() as c:
        c.execute(text("drop schema public cascade; create schema public;"))
    os.environ["BOUNDARY_MIGRATION_URL"] = URL
    command.upgrade(Config("alembic.ini"), "head")
    yield eng
    eng.dispose()
