"""Player specialisations (spec section 7): what a player is best used for, beyond the overall rating.

Derived on read from the attributes the engine already uses plus the permanent bowling type, by the same
function engine v7 uses in matches (app.engine.v7.engine.specialisations), so what the screen says is what
the match does. Nothing is stored and nothing can be bought or rerolled: a label changes only when the
attributes change through training or ageing.

Match effects apply only to matches played on engine v7, which starts when the default-off engine_v7 flag
is on. Until then every screen says the labels are a guide only."""
from typing import Any

from sqlalchemy import Connection

from app.engine.v7 import engine as v7

# code -> (group, label, plain effect in the situation it applies to)
LABELS: dict[str, tuple[str, str, str]] = {
    "opener": ("batting", "Opening batter", "Gets out less in overs 1 to 6."),
    "powerplay_aggressor": ("batting", "Powerplay aggressor", "Hits more boundaries in overs 1 to 6, at a small extra risk."),
    "anchor": ("batting", "Anchor", "Gets out less in overs 7 to 15, rotating the strike instead of hitting big."),
    "middle_order": ("batting", "Middle-order batter", "Runs more ones and twos and plays fewer dots in overs 7 to 15."),
    "spin_specialist": ("batting", "Plays spin well", "Hits more boundaries and gets out less against spinners."),
    "pace_specialist": ("batting", "Plays pace well", "Hits more boundaries and gets out less against fast bowlers."),
    "finisher": ("batting", "Finisher", "Hits more boundaries and gets out less in overs 16 to 20."),
    "keeper_batter": ("batting", "Wicketkeeper-batter", "Plays fewer dots in overs 7 to 15."),
    "new_ball": ("bowling", "New-ball bowler", "Takes more wickets and concedes fewer boundaries in overs 1 to 6."),
    "swing": ("bowling", "Swing bowler", "Takes more wickets in overs 1 to 6, at a small cost in boundaries."),
    "strike": ("bowling", "Strike bowler", "Takes more wickets in every phase, at a small cost in boundaries."),
    "fast": ("bowling", "Fast bowler", "Bowls more dot balls in every phase."),
    "controller": ("bowling", "Middle-overs controller", "Concedes fewer boundaries in overs 7 to 15."),
    "attacking_spinner": ("bowling", "Attacking spinner", "Takes more wickets in overs 7 to 15, at a small cost in boundaries."),
    "economical": ("bowling", "Economical bowler", "Concedes fewer boundaries in every phase, but takes fewer wickets."),
    "death": ("bowling", "Death-overs specialist", "Concedes fewer boundaries in overs 16 to 20."),
    "batting_all_rounder": ("all_rounder", "Batting all-rounder", "Leans to batting: stronger shots than deliveries."),
    "bowling_all_rounder": ("all_rounder", "Bowling all-rounder", "Leans to bowling: stronger deliveries than shots."),
    "pace_bowling_all_rounder": ("all_rounder", "Pace-bowling all-rounder", "Bats and bowls pace."),
    "spin_bowling_all_rounder": ("all_rounder", "Spin-bowling all-rounder", "Bats and bowls spin."),
}
CODES = tuple(LABELS)
# the columns specialisations read; every query that feeds codes() must select these
COLUMNS = ("id", "role", "batting", "bowling", "power", "composure", "pace_handling", "spin_handling",
           "accuracy", "bowl_style")
NOTE_ON = "Specialisations change results in their situations. Overall rating still matters most."
NOTE_OFF = "A guide to each player's best job. Matches do not use specialisations yet."


def codes(row: Any) -> list[str]:
    """Specialisation codes for one player row (any object or mapping with COLUMNS), strongest first."""
    get = row.get if isinstance(row, dict) else lambda k: getattr(row, k)
    p = {k: get(k) for k in COLUMNS}
    p["id"] = str(p["id"])
    bat, bowl, ar = v7.specialisations(p)  # type: ignore[no-untyped-call]
    return [*bat, *bowl, *ar]


def match_codes(player: dict[str, Any]) -> list[str]:
    """Codes for a player inside a match state (the kick-off snapshot the engine plays with). The snapshot has
    no bowl_style column; v7 derives it from the id with the same rule as migration 0037."""
    try:
        bat, bowl, ar = v7.specialisations(player)  # type: ignore[no-untyped-call]
    except KeyError:  # a snapshot missing a skill the rule reads: show nothing rather than guess
        return []
    return [*bat, *bowl, *ar]


def with_specialisations(player: dict[str, Any]) -> dict[str, Any]:
    """A market player dict plus its specialisation codes (ListedPlayer.specialisations)."""
    return {**player, "specialisations": codes(player)}


def describe(row: Any) -> list[dict[str, str]]:
    return [{"code": c, "group": LABELS[c][0], "label": LABELS[c][1], "effect": LABELS[c][2]} for c in codes(row)]


def in_matches(conn: Connection) -> bool:
    """True when new matches start on engine v7 (the only engine that reads specialisations)."""
    from app.engine.registry import new_match_version
    return new_match_version(conn) == "v7"


def note(conn: Connection) -> str:
    return NOTE_ON if in_matches(conn) else NOTE_OFF

