"""Detailed player profile (PP-01..): identity, franchise, roles, grouped attributes with what each does.

Read-only. Privacy follows the market: the full attribute sheet and potential are shown for the caller's
own players and for players in an open auction (both already visible there); any other club's player
shows identity, role, age and rating only. The private retirement age is never used.

Batting hand and bowling type are the permanent players.bat_hand / bowl_style columns (migration 0037), so
the profile and the market always agree. Home region is derived from the permanent id with a fixed,
versioned rule and is flavour only; regions are fictional. Specialisations (spec section 7) come from
app.domains.players.specialisations and are shown only where the attribute sheet is shown. `form` is not shown: it is always 0 and no engine reads
it, so it would be a decorative number (spec: avoid decorative statistics)."""
import hashlib
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.domains.players import specialisations as spec
from app.engine.v3 import engine as v3

IDENTITY_RULE = "id-v1"  # changing the list or the hash would change every player's region: never edit
REGIONS = ("Saltmarsh", "Emberhill", "Lantern Bay", "Ironvale", "Monsoon Reach", "Redsand", "Tidewater",
           "Kestrel Plains", "Cinder Coast", "Juniper Hills", "Stonebridge", "Amber Delta")
BOWL_LABEL = {"right_arm_fast": "Right-arm fast", "left_arm_fast": "Left-arm fast",
              "right_arm_medium": "Right-arm medium", "off_spin": "Off-spin", "leg_spin": "Leg-spin",
              "left_arm_orthodox": "Left-arm orthodox spin", "left_arm_wrist": "Left-arm wrist spin"}
ATTR_GROUPS: tuple[tuple[str, tuple[tuple[str, str, str], ...]], ...] = (
    ("Batting", (
        ("batting", "Batting", "Main batting skill: the biggest part of every ball's edge when batting."),
        ("power", "Power", "Turns good balls into boundaries; part of the batting edge."),
        ("pace_handling", "Playing pace", "Adds to the batting edge against fast bowlers."),
        ("spin_handling", "Playing spin", "Adds to the batting edge against spinners."),
    )),
    ("Bowling", (
        ("bowling", "Bowling", "Main bowling skill: the biggest part of the edge when bowling."),
        ("accuracy", "Accuracy", "Cuts extras and matters more when you bowl to defend or at the death."),
    )),
    ("All phases", (
        ("fielding", "Fielding", "The XI's average fielding shifts every ball."),
        ("composure", "Composure", "Helps when wickets fall or the required rate climbs."),
    )),
)
ATTRS = tuple(k for _, items in ATTR_GROUPS for k, _, _ in items)


def _pick(pid: UUID, salt: str, options: tuple[str, ...]) -> str:
    h = hashlib.sha256(f"{IDENTITY_RULE}:{salt}:{pid}".encode()).digest()
    return options[h[0] % len(options)]


def identity(p: Any) -> dict[str, str | None]:
    return {"batting_hand": "Left" if p.bat_hand == "left" else "Right",
            "bowling_style": BOWL_LABEL[p.bowl_style] if p.bowl_style else None,
            "region": _pick(p.id, "region", REGIONS)}


def secondary_role(p: Any) -> str | None:
    """Derived from the attributes the engine uses, never stored: a second job this player can do."""
    if p.role in ("Fast bowler", "Spinner"):
        return "Lower-order batter" if p.batting >= 50 else None
    if p.role == "All-rounder":
        lean = [c for c in spec.codes(p) if c in ("batting_all_rounder", "bowling_all_rounder")]
        return spec.LABELS[lean[0]][1] if lean else None
    if p.bowling >= 55:
        return "Part-time bowler"
    if p.fielding >= 80:
        return "Specialist fielder"
    return None


def stage(age: int, rating: int, potential: int) -> str:
    if potential - rating <= 2:
        return "At their peak" if age < 30 else "Veteran"
    return "Rising" if age <= 25 else "Developing" if age < 30 else "Veteran"


def player_profile(conn: Connection, me: UUID, player_id: UUID) -> dict[str, Any]:
    p = conn.execute(text(
        f"select p.id, p.name, p.role, p.age, p.rating, p.potential, p.status, p.club_id, p.bat_hand, p.bowl_style, p.nationality, "
        f"(not p.nontradable and (p.starter_lock_until is null or p.starter_lock_until <= now())) as can_trade, {', '.join('p.' + a for a in ATTRS)}, c.name as club_name, c.is_platform, "
        "(select a.id from auctions a where a.player_id=p.id and a.status='open' limit 1) as auction_id "
        "from players p left join clubs c on c.id=p.club_id where p.id=:p"), {"p": player_id}).first()
    if p is None:
        raise ApiError(404, Reason.NOT_FOUND, "Player not found.")
    mine = p.club_id == me and p.status == "owned"
    full = mine or p.auction_id is not None
    if p.status == "owned" and p.club_id is not None and not p.is_platform:
        franchise: dict[str, Any] = {"kind": "club", "club_id": p.club_id, "name": p.club_name}
    elif p.status == "retired":
        franchise = {"kind": "retired", "club_id": None, "name": "Retired"}
    else:
        franchise = {"kind": "pool", "club_id": None, "name": "Player pool"}
    groups = [{"name": g, "attributes": [{"key": k, "label": label, "value": getattr(p, k) if full else None,
                                          "effect": effect} for k, label, effect in items]} for g, items in ATTR_GROUPS]
    training = None
    if mine:
        t = conn.execute(text("select count(*) as n, coalesce(sum(skill_after-skill_before),0) as pts, max(created_at) "
                              "as last from training_events where player_id=:p and club_id=:c"),
                         {"p": p.id, "c": me}).one()
        training = {"sessions": int(t.n), "points_gained": int(t.pts), "last_at": t.last,
                    "xp_per_session": v3.training_points(p.age)}  # type: ignore[no-untyped-call]
    return {
        "id": p.id, "name": p.name, "age": p.age, "role": p.role, "secondary_role": secondary_role(p),
        **identity(p), "nationality": p.nationality, "identity_note": "Batting hand and region do not affect matches. Bowling type shapes "
        "specialisations.",
        "specialisations": spec.describe(p) if full else None, "specialisation_note": spec.note(conn),
        "rating": p.rating, "potential": p.potential if full else None,
        "stage": stage(p.age, p.rating, p.potential) if full else None,
        "franchise": franchise, "mine": mine, "auction_id": p.auction_id, "full": full,
        "tradable": bool(p.can_trade) if mine else None,
        "groups": groups, "training": training,
    }
