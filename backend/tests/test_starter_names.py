"""Starter squads never contain two players with the same name (display only; the engine ignores names)."""
from uuid import uuid4

from app.domains.players.starter import generate, unique_names


def test_unique_names_removes_duplicates_and_keeps_order() -> None:
    players = [{"name": "Aman Soni"}, {"name": "Aman Soni"}, {"name": "Dev Rao"}, {"name": "Aman Soni"}]
    out = unique_names(players, seed=7)
    names = [p["name"] for p in out]
    assert len(set(names)) == 4
    assert names[0] == "Aman Soni" and names[2] == "Dev Rao"


def test_unique_names_is_deterministic() -> None:
    players = [{"name": "Aman Soni"}] * 5
    assert unique_names([dict(p) for p in players], 3) == unique_names([dict(p) for p in players], 3)


def test_generated_squads_have_distinct_names() -> None:
    for _ in range(200):
        squad = unique_names(generate(uuid4(), 12345), seed=1)
        names = [p["name"] for p in squad]
        assert len(names) == len(set(names))
