"""Engine v4 captaincy wrapper: a bounded composure nudge to the XI, applied to the snapshot before play.
No captain means the team is returned unchanged, so every V3 golden hash still holds."""
import copy

from app.engine import captaincy as v4
from app.engine.v3 import engine as eng


def _team(seed: int = 3) -> dict:  # type: ignore[type-arg]
    t = {"id": "A", "name": "A", "players": eng.squad("A", seed)}
    t["xi"], t["bench"] = eng.default_lineup(t["players"])
    return t


def _ids(t: dict) -> tuple[str, str]:  # type: ignore[type-arg]
    return t["xi"][0], t["xi"][1]


def test_no_leaders_changes_nothing() -> None:
    t = _team()
    assert v4.apply_captaincy(t, None, None) == t


def test_input_is_never_mutated() -> None:
    t = _team()
    before = copy.deepcopy(t)
    c, v = _ids(t)
    v4.apply_captaincy(t, c, v)
    assert t == before


def test_nudge_is_bounded_and_follows_the_captains_composure() -> None:
    t = _team()
    cap = t["xi"][0]
    for comp in (20, 40, 62, 70, 82, 95):
        tt = copy.deepcopy(t)
        next(p for p in tt["players"] if p["id"] == cap)["composure"] = comp
        out = v4.apply_captaincy(tt, cap, None)
        deltas = {p["id"]: p["composure"] - q["composure"] for p, q in zip(out["players"], tt["players"], strict=True)}
        for pid in tt["xi"]:
            assert -v4.MAX_NUDGE <= deltas[pid] <= v4.MAX_NUDGE
        assert all(deltas[p["id"]] == 0 for p in tt["players"] if p["id"] not in tt["xi"])
        assert (deltas[cap] > 0) == (comp > 70) and (deltas[cap] < 0) == (comp < 70)


def test_vice_takes_over_only_when_the_captain_is_not_in_the_xi() -> None:
    t = _team()
    cap, vice = _ids(t)
    out = v4.apply_captaincy(t, "not-in-xi", vice)
    assert out == v4.apply_captaincy(t, vice, None)
    assert v4.apply_captaincy(t, "not-in-xi", "also-not") == t
    assert v4.apply_captaincy(t, cap, vice) == v4.apply_captaincy(t, cap, None)  # vice never stacks
