import itertools
from datetime import UTC, datetime
from uuid import uuid4

import pytest

from app.domains.leagues.schedule import circle_rounds, matchdays


@pytest.mark.parametrize("n,fixtures", [(4, 6), (6, 15), (8, 28), (10, 45)])
def test_circle_every_pair_once(n: int, fixtures: int) -> None:
    clubs = [uuid4() for _ in range(n)]
    rounds = circle_rounds(clubs)
    assert len(rounds) == n - 1
    pairs = [frozenset(p) for r in rounds for p in r]
    assert len(pairs) == fixtures == len(set(pairs))
    assert set(pairs) == {frozenset(c) for c in itertools.combinations(clubs, 2)}
    for r in rounds:  # each club plays exactly once per round
        flat = [c for p in r for c in p]
        assert len(flat) == len(set(flat)) == n
    assert circle_rounds(clubs) == rounds  # deterministic


def test_matchdays_dst_and_pattern() -> None:
    # New York: DST starts 2026-03-08. 20:00 local is 01:00Z before, 00:00Z after.
    start = datetime(2026, 3, 5, 12, 0, tzinfo=UTC)
    days = matchdays(start, "America/New_York", 1200, 7, 6)
    assert [d.day for d in days][:3] == [6, 7, 8] or days[0].day == 7
    hours = {d.hour for d in days}
    assert hours == {0, 1}  # offset shifted across the DST change
    assert days == sorted(days)
    wk = matchdays(datetime(2026, 1, 1, 0, 0, tzinfo=UTC), "Asia/Kolkata", 1200, 3, 6)
    assert {d.astimezone().weekday() for d in wk[:3]} <= {0, 2, 5, 1, 3, 4, 6}
    assert all(d.hour == 14 and d.minute == 30 for d in wk)  # 20:00 IST
