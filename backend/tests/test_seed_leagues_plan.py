from app.domains.leagues.service import CAPACITIES, FREQUENCIES
from app.workers import seed_leagues as s


def test_plan_is_50_unique_valid_leagues():
    rows = s.plan(50)
    assert len(rows) == 50
    assert len({r[0] for r in rows}) == 50  # unique league names
    assert len({r[1] for r in rows}) == 50  # unique host club names
    for name, _city, cap, freq, slot in rows:
        assert 2 <= len(name) <= 40
        assert cap in CAPACITIES and freq in FREQUENCIES
        assert 0 <= slot <= 1439 and slot % 30 == 0


def test_plan_is_deterministic():
    assert s.plan(50) == s.plan(50)
