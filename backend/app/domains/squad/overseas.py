"""Overseas players (policy overseas-v1, IPL style; founder request 2027-01-02).

A club picks its home country once (any ISO country, app/domains/clubs/countries.py). A player is overseas for a
club when their nationality is not the club's country. The rule:

- At most 4 overseas players in a playing XI (line-up validation, saved line-ups, the best-XI fallback).
- At most 8 overseas players in a squad. Bids, auction settlement, trades and scouting never take a club above 8;
  a club that is already above 8 (existing squads got random nationalities) can only go down.
- Impact Player: if the starting XI has 4 overseas players, the incoming player must be domestic.

A club with no country yet has no overseas players, so nothing changes for it until it picks one. The frozen
match engines never see any of this: line-ups reach them already legal, and the Impact rule is applied around
the engine (manual swaps are validated; the engine's own automatic swap is recomputed on a copy whose nominees
exclude overseas players). New matches store the overseas list in their origin; older origins have none and
replay exactly as before.

Nationalities are drawn on the server only: new players from the club-country mix, existing players from a fixed
hash of their permanent id, so retrying a request can never reroll one."""
import copy
import random
from dataclasses import dataclass
from itertools import combinations
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.clubs import countries
from app.engine.v3 import engine as v3


@dataclass(frozen=True)
class OverseasPolicy:
    version: str = "overseas-v1"
    xi_cap: int = 4
    squad_cap: int = 8
    existing_domestic_pct: int = 70   # owned players of a club that picks its country later
    starter_domestic_pct: int = 75    # a new club's starter squad
    starter_max_overseas: int = 6     # keeps every new squad inside the 8 cap
    best_xi_candidates: int = 10      # strongest overseas players the best-XI search tries


POLICY = OverseasPolicy()


def nationality(pid: UUID | str, stored: str | None) -> str:
    """The stored nationality, or the fixed one a player without one takes (see countries.derived)."""
    return stored or countries.derived(pid)


def club_country(conn: Connection, club: UUID) -> str | None:
    c = conn.execute(text("select country from clubs where id=:c"), {"c": club}).scalar()
    return str(c) if c else None


def _owned(conn: Connection, club: UUID) -> list[Any]:
    return list(conn.execute(text("select id, nationality from players where club_id=:c and status='owned'"),
                             {"c": club}).all())


def overseas_ids(conn: Connection, club: UUID) -> set[str] | None:
    """Ids of the club's owned overseas players; None when the club has no country (no rule applies)."""
    country = club_country(conn, club)
    if country is None:
        return None
    return {str(r.id) for r in _owned(conn, club) if nationality(r.id, r.nationality) != country}


def count_in(ids: list[str], overseas: set[str] | None) -> int:
    return 0 if overseas is None else sum(1 for p in dict.fromkeys(ids) if p in overseas)


# ---- line-ups ----------------------------------------------------------------------------------------------

def best_lineup(players: list[dict[str, Any]], overseas: set[str] | None) -> tuple[list[str], list[str]] | None:
    """The engine's own best legal XI + 5 nominees, with at most `xi_cap` overseas players in the XI.
    Same as `v3.default_lineup` whenever that already fits. None when no legal selection exists."""
    xi, bench = v3.default_lineup(players)  # type: ignore[no-untyped-call]
    legal = bool(v3.valid_xi(players, xi, bench))  # type: ignore[no-untyped-call]
    if legal and count_in(xi, overseas) <= POLICY.xi_cap:
        return xi, bench
    if overseas is None:
        return None
    dom = [p for p in players if p["id"] not in overseas]
    ovs = sorted((p for p in players if p["id"] in overseas),
                 key=lambda p: (-p["rating"], p["id"]))[:POLICY.best_xi_candidates]
    by_rating = sorted(players, key=lambda p: (-p["rating"], p["id"]))
    best: tuple[list[str], list[str]] | None = None
    best_score = -1
    for k in range(min(POLICY.xi_cap, len(ovs)), -1, -1):
        for combo in combinations(ovs, k):
            pool = dom + list(combo)
            if len(pool) < 11:
                continue
            x, _ = v3.default_lineup(pool)  # type: ignore[no-untyped-call]
            ids = set(x)
            b = [p["id"] for p in by_rating if p["id"] not in ids][:5]
            if not v3.valid_xi(players, x, b):  # type: ignore[no-untyped-call]
                continue
            score = sum(p["rating"] for p in pool if p["id"] in ids)
            if score > best_score:
                best, best_score = (x, b), score
    return best


# ---- squad cap ---------------------------------------------------------------------------------------------

def _limit_error(what: str) -> ApiError:
    return ApiError(409, Reason.OVERSEAS_LIMIT,
                    f"{what} Squads can have at most {POLICY.squad_cap} overseas players.",
                    details={"squad_cap": POLICY.squad_cap, "xi_cap": POLICY.xi_cap})


def incoming_overseas(conn: Connection, club: UUID, pids: list[UUID]) -> int:
    """How many of these players would be overseas at this club (0 when it has no country)."""
    country = club_country(conn, club)
    if country is None or not pids:
        return 0
    rows = conn.execute(text("select id, nationality from players where id = any(:p)"), {"p": list(pids)}).all()
    return sum(1 for r in rows if nationality(r.id, r.nationality) != country)


def check_bid(conn: Connection, club: UUID, auction_id: UUID, player_id: UUID) -> None:
    """Taking the lead on an overseas player: owned overseas + overseas players it leads elsewhere + 1 <= cap."""
    if not incoming_overseas(conn, club, [player_id]):
        return
    country = club_country(conn, club)
    owned = sum(1 for r in _owned(conn, club) if nationality(r.id, r.nationality) != country)
    led = conn.execute(text(
        "select p.id, p.nationality from reservations r join auctions a on a.id=r.auction_id "
        "join players p on p.id=a.player_id where r.club_id=:c and r.status='active' and r.auction_id<>:a"),
        {"c": club, "a": auction_id}).all()
    leading = sum(1 for r in led if nationality(r.id, r.nationality) != country)
    if owned + leading + 1 > POLICY.squad_cap:
        raise _limit_error(f"You already have {owned + leading} overseas players, counting bids you lead.")


def would_exceed(conn: Connection, club: UUID, incoming: list[UUID]) -> bool:
    """Adding these players would take the club above the squad cap (settlement, scouting)."""
    n = incoming_overseas(conn, club, incoming)
    if n == 0:
        return False
    ov = overseas_ids(conn, club) or set()
    return len(ov) + n > POLICY.squad_cap


def check_after_move(conn: Connection, club: UUID, before: int) -> None:
    """After a trade: above the cap is allowed only if the club did not gain overseas players."""
    after = len(overseas_ids(conn, club) or set())
    if after > POLICY.squad_cap and after > before:
        raise _limit_error("The trade would take a squad above its overseas limit.")


def stamp(conn: Connection, pids: list[UUID]) -> None:
    """Fix the nationality of players who have none yet (their derived one), before they change club."""
    for r in conn.execute(text("select id from players where id = any(:p) and nationality is null"),
                          {"p": list(pids)}).all():
        conn.execute(text("update players set nationality=:n where id=:p and nationality is null"),
                     {"n": countries.derived(r.id), "p": r.id})


# ---- drawing nationalities ---------------------------------------------------------------------------------

def club_mix(conn: Connection, exclude: str | None = None) -> list[tuple[str, int]]:
    """How many active clubs each country has (the pool follows it); the fixed fallback while none has one."""
    rows = conn.execute(text("select country, count(*) n from clubs where released_at is null and country is not "
                             "null group by country order by country")).all()
    mix = [(str(r.country), int(r.n)) for r in rows if r.country != exclude]
    return mix or [(c, w) for c, w in countries.FALLBACK if c != exclude]


def pool_nationality(conn: Connection, u: float) -> str:
    return countries.weighted(club_mix(conn), u)


def _legalise(players: list[dict[str, Any]], nat: dict[str, str], country: str) -> None:
    """Make overseas players domestic (strongest first) until a legal XI exists; rarely needed."""
    for p in sorted(players, key=lambda p: (-p["rating"], p["id"])):
        ov = {q["id"] for q in players if nat[q["id"]] != country}
        if best_lineup(players, ov) is not None:
            return
        if p["id"] in ov:
            nat[p["id"]] = country


def starter_nationalities(conn: Connection, players: list[dict[str, Any]], country: str,
                          seed: int) -> dict[str, str]:
    """Nationalities for a new club's starter squad (engine ids -> code), from the private starter seed."""
    rng = random.Random(seed ^ 0x0F5EA5)
    mix = club_mix(conn, exclude=country)
    nat: dict[str, str] = {}
    n_over = 0
    for p in players:
        overseas = rng.randrange(100) >= POLICY.starter_domestic_pct and n_over < POLICY.starter_max_overseas
        nat[p["id"]] = countries.weighted(mix, rng.random()) if overseas else country
        n_over += overseas
    _legalise(players, nat, country)
    return nat


def set_country(conn: Connection, club: UUID, country: str) -> dict[str, Any]:
    """Pick the club's home country, once. Owned players without a nationality get one (about 70% domestic,
    from a fixed hash of each player id). Caller holds the club lock. Returns the new club version."""
    from app.domains.players.starter import roster_for_engine  # local: starter imports this module

    if not countries.valid(country):
        raise ApiError(422, Reason.INVALID, "Choose a country from the list.")
    lock_resources(conn, [("club", str(club))])
    cur = conn.execute(text("select country, version from clubs where id=:c"), {"c": club}).one()
    if cur.country == country:
        return {"country": country, "version": cur.version}
    if cur.country is not None:
        raise ApiError(409, Reason.INVALID, "Your club's country is already set and can't be changed.")
    mix = club_mix(conn, exclude=country)
    roster = roster_for_engine(conn, club)
    stored = {str(r.id): r.nationality for r in _owned(conn, club)}
    nat: dict[str, str] = {}
    for p in roster:
        if stored.get(p["id"]):
            nat[p["id"]] = str(stored[p["id"]])
        elif countries.unit(p["id"], f"club:{club}") * 100 < POLICY.existing_domestic_pct:
            nat[p["id"]] = country
        else:
            nat[p["id"]] = countries.weighted(mix, countries.unit(p["id"], "foreign"))
    _legalise(roster, nat, country)
    for pid, code in nat.items():
        if not stored.get(pid):
            conn.execute(text("update players set nationality=:n where id=:p and nationality is null"),
                         {"n": code, "p": pid})
    v = conn.execute(text("update clubs set country=:k, version=version+1 where id=:c returning version"),
                     {"k": country, "c": club}).scalar_one()
    return {"country": country, "version": v}


# ---- matches -----------------------------------------------------------------------------------------------

def origin_info(conn: Connection, club: UUID) -> dict[str, Any] | None:
    """What a new match stores about one side's overseas players (None: no rule for this side)."""
    ov = overseas_ids(conn, club)
    if ov is None:
        return None
    return {"policy": POLICY.version, "cap": POLICY.xi_cap, "ids": sorted(ov)}


def attach(s: dict[str, Any], home: dict[str, Any], away: dict[str, Any]) -> None:
    """Copy the origin's overseas lists into a freshly built match state. Older origins: no change."""
    info = {str(i): t["overseas"] for i, t in enumerate((home, away)) if t.get("overseas")}
    if info:
        s["overseas"] = info


def blocked(s: dict[str, Any], side: int, incoming: str) -> bool:
    """IPL rule: with a full quota of overseas players in the starting XI, the Impact Player must be domestic."""
    o = (s.get("overseas") or {}).get(str(side))
    if not o:
        return False
    ids = set(o["ids"])
    return incoming in ids and sum(1 for x in s["teams"][side]["xi"] if x in ids) >= o["cap"]


def guard(eng: Any, s: dict[str, Any], step: dict[str, Any]) -> dict[str, Any]:
    """`step` with every Impact swap the overseas rule forbids taken out. Where a side sent nothing (the engine
    would suggest its own swap), the suggestion is worked out on a copy whose nominees exclude the players that
    may not come on, and sent explicitly, so the engine's choice is otherwise unchanged. Same order as the
    engine: batting side first. Draws no random number; a state without overseas lists is returned as is."""
    if s.get("phase") != "live" or not s.get("overseas"):
        return step
    i = eng.current(s)
    out = dict(step)
    trial = copy.deepcopy(s)
    for side in (i["bat"], i["bowl"]):
        c = step.get(str(side)) or {}
        v = c.get("impact")
        if v and blocked(s, side, v["incoming"]):
            out[str(side)] = {**c, "impact": None}
            v = None
        elif not c and (s.get("overseas") or {}).get(str(side)):
            probe = copy.deepcopy(trial)
            probe["teams"][side]["bench"] = [b for b in probe["teams"][side]["bench"] if not blocked(s, side, b)]
            v = eng.recommend_impact(probe, side)
            out[str(side)] = {"impact": v, "auto_impact": True}  # engines from v8 treat it as their own swap
        if v:
            try:
                eng.impact(trial, side, v["incoming"], v["outgoing"])
            except (ValueError, KeyError):
                pass  # an illegal stored swap: the engine raises on the real state and the caller falls back
    return out
