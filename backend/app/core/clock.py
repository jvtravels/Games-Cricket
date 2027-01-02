"""Server time. Deadlines use the database clock; tests inject a fixed clock."""
from datetime import UTC, datetime
from typing import Protocol

from sqlalchemy import Connection, text


class Clock(Protocol):
    def now(self, conn: Connection) -> datetime: ...


class DbClock:
    def now(self, conn: Connection) -> datetime:
        now: datetime = conn.execute(text("select now()")).scalar_one()
        return now


class FixedClock:
    def __init__(self, at: datetime) -> None:
        assert at.tzinfo is not None
        self.at = at.astimezone(UTC)

    def now(self, conn: Connection) -> datetime:
        return self.at
