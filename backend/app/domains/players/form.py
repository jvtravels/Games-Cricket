"""Player form (spec section 11), policy `form-v1`.

Form is a short-term trend read from the player's last five eligible competitive matches
(`player_match_stats`: league and playoff fixtures, written by the server when it records a result).
A match is eligible when the player batted (faced a ball or was out) or bowled at least one over.

Each eligible match gets a batting and/or bowling score from -10 to +10, judged against what the role
needs rather than raw totals:
- batting: runs against a target for the batting position, strike rate against the match's own scoring
  rate (the par) adjusted for the role (finishers are expected to go faster, anchors may go slower),
  small credit for staying not out and a small penalty for a cheap dismissal;
- bowling: wickets against about one per four overs, economy against the match's par;
- opposition: a good score against a stronger XI counts up to 25% more, a poor one up to 25% less
  (and the reverse against a weaker XI), using both XIs' average ratings at kick-off.

The match score weights batting and bowling by role. Form is the recency-weighted average (5,4,3,2,1)
of the last five, then eases back towards neutral when the player has not played for a while
(half-life 10 days after a 3-day grace). Fewer than three eligible matches is neutral.

Limited simulation effect (only when the `form_effects` flag is on, default off): when a team is built
for a new match, batting and bowling move by at most 2 points (1 point per 4 form points). Ability
stays dominant: see `tests/test_player_form.py::test_form_effect_is_small_against_ability`.

Reads use public match facts only (the same as a career page). The clock is the database's, never
the client's. No match RNG, seed or future ball is read."""
import math
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason


@dataclass(frozen=True)
class FormPolicy:
    version: str = "form-v1"
    window: int = 5
    min_matches: int = 3
    weights: tuple[int, ...] = (5, 4, 3, 2, 1)   # most recent first
    grace_days: float = 3.0
    half_life_days: float = 10.0
    opp_span: float = 40.0        # rating gap for the full opposition adjustment
    opp_cap: float = 0.25
    default_par_sr: float = 130.0  # runs per 100 balls when a match has no batting data
    hot: float = 4.0
    good: float = 1.5
    effect_step: float = 4.0      # form points per skill point
    effect_cap: int = 2           # never more than 2 skill points either way


FORM = FormPolicy()

# Batting position bucket: (expected runs, strike-rate multiplier against par).
_BUCKETS = {"top": (26.0, 1.0), "middle": (22.0, 1.05), "lower_middle": (14.0, 1.2), "tail": (6.0, 0.9)}
_ROLE_BUCKET = {"Opener": "top", "Anchor": "top", "Middle order": "middle", "Wicketkeeper": "middle",
                "Finisher": "lower_middle", "All-rounder": "lower_middle", "Fast bowler": "tail", "Spinner": "tail"}
_ROLE_SR = {"Anchor": 0.92, "Finisher": 1.1}
# How much each part counts for the role: (batting, bowling).
_ROLE_WEIGHT = {"All-rounder": (1.0, 1.0), "Fast bowler": (0.3, 1.0), "Spinner": (0.3, 1.0)}
LABELS = {"hot": "In form", "good": "Good form", "neutral": "Neutral", "poor": "Poor form", "cold": "Out of form"}


def _clamp(x: float, a: float, b: float) -> float:
    return max(a, min(b, x))


def _bucket(bat_pos: int | None, role: str) -> str:
    if bat_pos is None:
        return _ROLE_BUCKET.get(role, "middle")
    return "top" if bat_pos <= 3 else "middle" if bat_pos <= 5 else "lower_middle" if bat_pos <= 7 else "tail"


def _opp(score: float, team: int | None, opp: int | None, p: FormPolicy) -> float:
    if team is None or opp is None or score == 0:
        return score
    f = 1 + _clamp((opp - team) / p.opp_span, -p.opp_cap, p.opp_cap)
    return score * f if score > 0 else score / f


def bat_score(m: dict[str, Any], role: str, p: FormPolicy = FORM) -> float | None:
    """-10..10, or None when the player did not bat."""
    balls, runs = int(m["balls"]), int(m["runs"])
    if not m["batted"] or (balls == 0 and not m["out"]):
        return None
    exp, mult = _BUCKETS[_bucket(m.get("bat_pos"), role)]
    target = (m.get("par_sr") or p.default_par_sr) * mult * _ROLE_SR.get(role, 1.0)
    s = 6 * _clamp((runs - exp) / exp, -1, 1.5)
    if balls >= 6:
        s += 3 * _clamp((100 * runs / balls - target) / target, -1, 1)
        s += 0 if m["out"] else 1
    elif m["out"] and balls <= 3:
        s -= 1  # a cheap dismissal
    return _clamp(_opp(s, m.get("team_rating"), m.get("opp_rating"), p), -10, 10)


def bowl_score(m: dict[str, Any], p: FormPolicy = FORM) -> float | None:
    """-10..10, or None when the player bowled less than an over."""
    balls = int(m["bowl_balls"])
    if balls < 6:
        return None
    par = (m.get("par_sr") or p.default_par_sr) * 6 / 100
    s = _clamp(4 * (int(m["wickets"]) - balls / 24), -4, 8)
    s += 5 * _clamp((par - 6 * int(m["bowl_runs"]) / balls) / par, -1, 1)
    return _clamp(_opp(s, m.get("team_rating"), m.get("opp_rating"), p), -10, 10)


def match_score(bat: float | None, bowl: float | None, role: str) -> float | None:
    wb, ww = _ROLE_WEIGHT.get(role, (1.0, 0.5))
    parts = [(v, w) for v, w in ((bat, wb), (bowl, ww)) if v is not None]
    if not parts:
        return None
    return sum(v * w for v, w in parts) / sum(w for _, w in parts)


def _wavg(vals: Sequence[float | None], weights: Sequence[int]) -> tuple[float | None, int]:
    pairs = [(v, w) for v, w in zip(vals, weights, strict=False) if v is not None]
    if not pairs:
        return None, 0
    return sum(v * w for v, w in pairs) / sum(w for _, w in pairs), len(pairs)


def label(score: float, p: FormPolicy = FORM) -> str:
    if score >= p.hot:
        return "hot"
    if score >= p.good:
        return "good"
    if score <= -p.hot:
        return "cold"
    if score <= -p.good:
        return "poor"
    return "neutral"


def recovery(days: float, p: FormPolicy = FORM) -> float:
    """Share of form kept after `days` without a match: form drifts back towards neutral."""
    return float(0.5 ** (max(0.0, days - p.grace_days) / p.half_life_days))


def effect(value: float | None, p: FormPolicy = FORM) -> int:
    """Skill points added (or taken) in a match when `form_effects` is on. Bounded by `effect_cap`."""
    if value is None:
        return 0
    n = min(p.effect_cap, math.floor(abs(value) / p.effect_step))
    return n if value > 0 else -n


def compute(role: str, rows: Iterable[dict[str, Any]], now: datetime, p: FormPolicy = FORM) -> dict[str, Any]:
    """Form from a player's matches, most recent first. Pure: no database, no clock of its own."""
    last: list[dict[str, Any]] = []
    for m in rows:
        b, w = bat_score(m, role, p), bowl_score(m, p)
        sc = match_score(b, w, role)
        if sc is None:
            continue  # did not bat or bowl an over: not an eligible match
        last.append({**m, "bat_score": b, "bowl_score": w, "score": sc})
        if len(last) == p.window:
            break
    n = len(last)
    out: dict[str, Any] = {"policy": p.version, "sample": n, "min_matches": p.min_matches, "last5": last,
                           "trend": "flat", "score": 0.0, "batting": None, "bowling": None, "label": "neutral",
                           "days_since": None, "recovery": 1.0}
    if n == 0:
        out["reason"] = "No competitive matches yet, so form is neutral."
        return out
    days = max(0.0, (now - last[0]["played_at"]).total_seconds() / 86400)
    keep = recovery(days, p)
    out["days_since"], out["recovery"] = round(days, 1), round(keep, 2)
    if n < p.min_matches:
        out["reason"] = (f"{n} of {p.min_matches} matches needed to judge form, so form is neutral for now.")
        return out
    score, _ = _wavg([m["score"] for m in last], p.weights)
    bat, nb = _wavg([m["bat_score"] for m in last], p.weights)
    bowl, nw = _wavg([m["bowl_score"] for m in last], p.weights)
    out["score"] = round((score or 0.0) * keep, 1)
    out["batting"] = round(bat * keep, 1) if bat is not None and nb >= 2 else None
    out["bowling"] = round(bowl * keep, 1) if bowl is not None and nw >= 2 else None
    out["label"] = label(out["score"], p)
    if n >= 4:
        recent = sum(m["score"] for m in last[:2]) / 2
        before = sum(m["score"] for m in last[2:]) / len(last[2:])
        out["trend"] = "up" if recent - before > p.good else "down" if before - recent > p.good else "flat"
    out["reason"] = _reason(out, keep)
    return out


def _part(name: str, v: float | None) -> str | None:
    if v is None:
        return None
    if v >= FORM.good:
        return f"{name} above what the role needs"
    if v <= -FORM.good:
        return f"{name} below what the role needs"
    return f"{name} about par for the role"


def _reason(f: dict[str, Any], keep: float) -> str:
    parts = [x for x in (_part("Batting", f["batting"]), _part("Bowling", f["bowling"])) if x]
    s = f"Last {f['sample']} matches, judged against the role, the match's scoring rate and the opposition."
    if parts:
        s += " " + "; ".join(parts) + "."
    if keep < 0.95:
        s += " Easing back towards neutral after a break from matches."
    return s


# ---------------------------------------------------------------------------------------------- reads

_ROWS = """
select * from (
  select s.player_id, s.fixture_id, s.played_at, s.club_id, s.batted, s.runs, s.balls, s.out, s.bowl_balls,
         s.bowl_runs, s.wickets, s.won, s.bat_pos, s.team_rating, s.opp_rating,
         oc.name opponent,
         (select 100.0 * sum(x.runs) / nullif(sum(x.balls), 0) from player_match_stats x
           where x.fixture_id = s.fixture_id) par_sr,
         row_number() over (partition by s.player_id order by s.played_at desc, s.fixture_id) rn
  from player_match_stats s
  join fixtures f on f.id = s.fixture_id
  join clubs oc on oc.id = case when f.home_club_id = s.club_id then f.away_club_id else f.home_club_id end
  where s.player_id = any(:ids)
) t where rn <= 20 order by player_id, played_at desc, fixture_id
"""


def _by_player(conn: Connection, ids: list[Any]) -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {str(i): [] for i in ids}
    if not ids:
        return out
    for r in conn.execute(text(_ROWS), {"ids": ids}).mappings():
        m = dict(r)
        m["par_sr"] = float(m["par_sr"]) if m["par_sr"] is not None else None
        out[str(r["player_id"])].append(m)
    return out


def _now(conn: Connection) -> datetime:
    return conn.execute(text("select now()")).scalar_one()  # type: ignore[no-any-return]


def _r(v: float | None) -> float | None:
    return None if v is None else round(v, 1)


def _public(f: dict[str, Any]) -> dict[str, Any]:
    """The form read model: public match facts and the derived scores, nothing private."""
    return {"policy": f["policy"], "label": f["label"], "label_text": LABELS[f["label"]], "score": f["score"],
            "trend": f["trend"], "batting": f["batting"], "bowling": f["bowling"], "sample": f["sample"],
            "min_matches": f["min_matches"], "days_since": f["days_since"], "reason": f["reason"]}


def player_form(conn: Connection, player_id: UUID) -> dict[str, Any]:
    p = conn.execute(text("select id, name, role from players where id=:p"), {"p": player_id}).mappings().one_or_none()
    if p is None:
        raise ApiError(404, Reason.NOT_FOUND, "Player not found.")
    f = compute(p["role"], _by_player(conn, [p["id"]])[str(p["id"])], _now(conn))
    last5 = [{"fixture_id": m["fixture_id"], "played_at": m["played_at"], "opponent": m["opponent"],
              "won": m["won"], "batted": m["batted"], "runs": m["runs"], "balls": m["balls"], "out": m["out"],
              "bowl_balls": m["bowl_balls"], "bowl_runs": m["bowl_runs"], "wickets": m["wickets"],
              "bat_score": _r(m["bat_score"]), "bowl_score": _r(m["bowl_score"]), "score": _r(m["score"])}
             for m in f["last5"]]
    return {"player_id": p["id"], "name": p["name"], "role": p["role"], **_public(f), "last5": last5}


def club_form(conn: Connection, club: UUID) -> dict[str, Any]:
    ps = conn.execute(text("select id, role from players where club_id=:c and status='owned' order by id"),
                      {"c": club}).mappings().all()
    rows, now = _by_player(conn, [p["id"] for p in ps]), _now(conn)
    return {"policy": FORM.version,
            "items": [{"player_id": p["id"], **_public(compute(p["role"], rows[str(p["id"])], now))} for p in ps]}


def forms_for(conn: Connection, players: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Form for engine/roster player dicts (need `id` and `role`)."""
    rows, now = _by_player(conn, [p["id"] for p in players]), _now(conn)
    return {str(p["id"]): compute(p["role"], rows[str(p["id"])], now) for p in players}


def effects_enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='form_effects'), false)")).scalar_one())


def apply_effects(players: list[dict[str, Any]], forms: dict[str, dict[str, Any]]) -> None:
    """Nudge batting and bowling by the bounded form effect, in place. Only called when the flag is on,
    before the team is stored at kick-off, so replays use the same numbers."""
    for pl in players:
        f = forms.get(str(pl["id"]))
        if not f:
            continue
        pl["batting"] = int(_clamp(pl["batting"] + effect(f["batting"]), 0, 99))
        pl["bowling"] = int(_clamp(pl["bowling"] + effect(f["bowling"]), 0, 99))
        pl["form"] = round(f["score"])
