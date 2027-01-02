"""The global player calendar and career phases. Both are versioned policies.

Ageing (`aging-calendar-v1`): every player ages at the same instant, the start of each game year. A game
year is 364 UTC days long, counted from a fixed epoch. Server time only.

Career phases (`career-phases-v1`) are labels for the curve the match engines already apply; they add no
gameplay effect. Development is while weekly training still earns at least 100 points (the engine's
`training_points` is 120 up to 21 and 100 up to 25). Prime is the rest of the years before the engine's
ageing step starts to take attributes away (from 30). Decline is from 30. A regression test keeps these
bounds equal to the engine's numbers, so the label can never drift from what actually happens."""
import math
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal


@dataclass(frozen=True)
class AgingPolicy:
    version: str
    epoch: datetime
    year_days: int


AGING = AgingPolicy("aging-calendar-v1", datetime(2026, 12, 28, tzinfo=UTC), 364)

Phase = Literal["development", "prime", "decline", "retired"]


@dataclass(frozen=True)
class PhasePolicy:
    version: str
    last_development_age: int   # last age with >= 100 training points
    decline_from: int           # first age the engine's ageing step lowers attributes


PHASES = PhasePolicy("career-phases-v1", last_development_age=25, decline_from=30)


def year_sql(ts: str) -> str:
    """SQL for the game year the timestamp expression `ts` falls in. Binds :epoch and :d (see sql_params)."""
    return (f"floor(extract(epoch from ({ts}) - cast(:epoch as timestamptz)) "
            f"/ (cast(:d as integer) * 86400.0))::int")


def sql_params() -> dict[str, object]:
    return {"epoch": AGING.epoch, "d": AGING.year_days}


def game_year_at(when: datetime) -> int:
    return math.floor((when - AGING.epoch).total_seconds() / (AGING.year_days * 86400))


def next_ageing_at(now: datetime) -> datetime:
    """When every player next ages: the start of the next game year."""
    return AGING.epoch + timedelta(days=AGING.year_days * (game_year_at(now) + 1))


def phase(age: int, retired: bool = False) -> Phase:
    if retired:
        return "retired"
    if age <= PHASES.last_development_age:
        return "development"
    return "prime" if age < PHASES.decline_from else "decline"
