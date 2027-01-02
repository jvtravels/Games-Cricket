"""Line-up rules with specific, fixable reasons. `problems` is empty exactly when the frozen engine's
`valid_xi` accepts the selection (a property test pins that). With `overseas` (a club that has a country) the XI
may also hold at most 4 overseas players (app/domains/squad/overseas.py)."""
from collections import Counter
from typing import Any

from app.domains.squad.overseas import POLICY, count_in
from app.engine.v3 import engine as v3

BATTERS = ("Opener", "Anchor", "Middle order", "Finisher")
KEEPER = "Wicketkeeper"
ALLROUND = "All-rounder"
BOWLERS = ("Fast bowler", "Spinner")
BOWLING_ROLES = ("Fast bowler", "Spinner", "All-rounder")  # the engine's is_bowler
ROLE_ORDER = ("Opener", "Anchor", "Middle order", "Finisher", "Wicketkeeper", "All-rounder", "Fast bowler",
              "Spinner")
MIN_BOWLERS = 5


def group(role: str) -> str:
    if role in BATTERS:
        return "batting"
    if role == KEEPER:
        return "keeping"
    if role == ALLROUND:
        return "all-rounder"
    return "bowling"


def problems(roster: list[dict[str, Any]], xi: list[str], bench: list[str],
             overseas: set[str] | None = None) -> list[str]:
    """Why this XI + bench can't be used, in the order a manager would fix them. [] means it is legal."""
    owned = {p["id"]: p for p in roster}
    out: list[str] = []
    dup = [pid for pid, n in Counter([*xi, *bench]).items() if n > 1]
    if dup:
        names = ", ".join(owned[d]["name"] if d in owned and "name" in owned[d] else "a player" for d in dup)
        out.append(f"A player can only be picked once: {names}.")
    gone = [pid for pid in dict.fromkeys([*xi, *bench]) if pid not in owned]
    if gone:
        out.append("1 selected player is no longer in your squad." if len(gone) == 1
                   else f"{len(gone)} selected players are no longer in your squad.")
    if len(xi) != 11:
        out.append(f"Pick 11 players for the XI (you have {len(xi)}).")
    if len(bench) != 5:
        out.append(f"Pick 5 Impact Player nominees (you have {len(bench)}).")
    sel = [owned[p] for p in dict.fromkeys(xi) if p in owned]
    if not any(p["role"] == KEEPER for p in sel):
        out.append("Pick a wicketkeeper in the XI.")
    nb = sum(1 for p in sel if p["role"] in BOWLING_ROLES)
    if nb < MIN_BOWLERS:
        out.append(f"Pick at least {MIN_BOWLERS} bowling options in the XI (fast bowlers, spinners or "
                   f"all-rounders); you have {nb}.")
    n_over = count_in(xi, overseas)
    if n_over > POLICY.xi_cap:
        out.append(f"Pick at most {POLICY.xi_cap} overseas players in the XI; you have {n_over}.")
    if not out and not v3.valid_xi(roster, xi, bench):  # type: ignore[no-untyped-call]
        out.append("This line-up isn't legal.")  # defensive: the engine is the final word
    return out
