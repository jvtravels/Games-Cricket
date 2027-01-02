"""Saved line-ups and a line-up per league.

A preset is a named XI (in batting order) plus 5 Impact Player nominees. It is checked when saved, and checked
again when a fixture starts: if a player has been sold or released since, the club's main line-up plays
instead (and if that is also invalid, the engine's best legal XI), and the manager gets an inbox note. A
preset never makes a match fail or a club forfeit."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources
from app.domains.players.starter import set_lineup
from app.domains.squad import overseas, rules
from app.domains.squad.analysis import saved_lineup, squad
from app.workers.queue import outbox_add

MAX_PRESETS = 8


def _clean_name(name: str) -> str:
    n = " ".join(name.split())
    if not 1 <= len(n) <= 30:
        raise ApiError(422, Reason.INVALID, "Name the line-up in 1 to 30 characters.")
    return n


def _check(conn: Connection, club: UUID, players: list[dict[str, Any]], xi: list[str], bench: list[str]) -> None:
    probs = rules.problems(players, xi, bench, overseas.overseas_ids(conn, club))
    if probs:
        raise ApiError(422, Reason.ROSTER_INVALID, " ".join(probs), details={"problems": probs})


def my_leagues(conn: Connection, club: UUID) -> list[dict[str, Any]]:
    """Leagues the club is in with a season that hasn't finished."""
    rows = conn.execute(text(
        "select distinct l.id, l.name from season_members m join seasons s on s.id=m.season_id "
        "join leagues l on l.id=s.league_id where m.club_id=:c and s.status in ('recruiting','active','playoffs') "
        "order by l.name, l.id"), {"c": club}).all()
    return [{"league_id": r.id, "name": r.name} for r in rows]


def list_presets(conn: Connection, club: UUID) -> dict[str, Any]:
    players = squad(conn, club)
    rows = conn.execute(text("select id, name, xi, bench, updated_at from lineup_presets where club_id=:c "
                             "order by created_at, id"), {"c": club}).all()
    assigned: dict[UUID, list[dict[str, Any]]] = {}
    leagues = my_leagues(conn, club)
    by_league = {r.league_id: r.preset_id for r in conn.execute(text(
        "select league_id, preset_id from league_lineups where club_id=:c"), {"c": club})}
    for lg in leagues:
        pid = by_league.get(lg["league_id"])
        lg["preset_id"] = pid
        if pid is not None:
            assigned.setdefault(pid, []).append({"league_id": lg["league_id"], "name": lg["name"]})
    items = []
    ov = overseas.overseas_ids(conn, club)
    for r in rows:
        xi, bench = [str(i) for i in r.xi], [str(i) for i in r.bench]
        probs = rules.problems(players, xi, bench, ov)
        items.append({"id": r.id, "name": r.name, "xi": xi, "bench": bench, "valid": not probs,
                      "problems": probs, "leagues": assigned.get(r.id, []), "updated_at": r.updated_at})
    return {"items": items, "max": MAX_PRESETS, "leagues": leagues}


def _one(conn: Connection, club: UUID, preset_id: UUID) -> dict[str, Any]:
    items: list[dict[str, Any]] = list_presets(conn, club)["items"]
    return next(i for i in items if i["id"] == preset_id)


def _get(conn: Connection, club: UUID, preset_id: UUID) -> Any:
    r = conn.execute(text("select * from lineup_presets where id=:p and club_id=:c"),
                     {"p": preset_id, "c": club}).one_or_none()
    if r is None:
        raise ApiError(404, Reason.NOT_FOUND, "That line-up doesn't exist.")
    return r


def _name_free(conn: Connection, club: UUID, name: str, skip: UUID | None = None) -> None:
    taken = conn.execute(text("select 1 from lineup_presets where club_id=:c and lower(name)=lower(:n) and "
                              "(cast(:s as uuid) is null or id<>:s)"), {"c": club, "n": name, "s": skip}).first()
    if taken:
        raise ApiError(422, Reason.INVALID, f"You already have a line-up called {name}.")


def create_preset(conn: Connection, club: UUID, name: str, xi: list[UUID] | None,
                  bench: list[UUID] | None) -> dict[str, Any]:
    """Save a line-up. Without xi/bench it saves the current main line-up."""
    lock_resources(conn, [("club", str(club))])
    n = _clean_name(name)
    count = conn.execute(text("select count(*) from lineup_presets where club_id=:c"), {"c": club}).scalar_one()
    if count >= MAX_PRESETS:
        raise ApiError(422, Reason.INVALID, f"You can save up to {MAX_PRESETS} line-ups. Delete one first.")
    _name_free(conn, club, n)
    players = squad(conn, club)
    if xi is None or bench is None:
        sx, sb = saved_lineup(players)
    else:
        sx, sb = [str(i) for i in xi], [str(i) for i in bench]
    _check(conn, club, players, sx, sb)
    pid = conn.execute(text("insert into lineup_presets (club_id, name, xi, bench) values "
                            "(:c, :n, cast(:x as uuid[]), cast(:b as uuid[])) returning id"),
                       {"c": club, "n": n, "x": sx, "b": sb}).scalar_one()
    return _one(conn, club, pid)


def update_preset(conn: Connection, club: UUID, preset_id: UUID, name: str | None, xi: list[UUID] | None,
                  bench: list[UUID] | None) -> dict[str, Any]:
    lock_resources(conn, [("club", str(club))])
    r = _get(conn, club, preset_id)
    n = r.name if name is None else _clean_name(name)
    if name is not None:
        _name_free(conn, club, n, preset_id)
    if (xi is None) != (bench is None):
        raise ApiError(422, Reason.INVALID, "Send the XI and the Impact Player nominees together.")
    sx = [str(i) for i in r.xi] if xi is None else [str(i) for i in xi]
    sb = [str(i) for i in r.bench] if bench is None else [str(i) for i in bench]
    if xi is not None:
        _check(conn, club, squad(conn, club), sx, sb)
    conn.execute(text("update lineup_presets set name=:n, xi=cast(:x as uuid[]), bench=cast(:b as uuid[]), "
                      "updated_at=now() where id=:p"), {"n": n, "x": sx, "b": sb, "p": preset_id})
    return _one(conn, club, preset_id)


def delete_preset(conn: Connection, club: UUID, preset_id: UUID) -> dict[str, Any]:
    lock_resources(conn, [("club", str(club))])
    _get(conn, club, preset_id)
    conn.execute(text("delete from lineup_presets where id=:p"), {"p": preset_id})  # cascades league use
    return list_presets(conn, club)


def apply_preset(conn: Connection, club: UUID, preset_id: UUID, expected_roster_version: int) -> dict[str, Any]:
    """Make a preset the main line-up (the one every league without its own line-up uses)."""
    lock_resources(conn, [("club", str(club))])
    r = _get(conn, club, preset_id)
    v = conn.execute(text("select roster_version from clubs where id=:c"), {"c": club}).scalar_one()
    if v != expected_roster_version:
        raise ApiError(409, Reason.STALE_VERSION, "Your squad changed. Reload and try again.",
                       details={"roster_version": v})
    set_lineup(conn, club, list(r.xi), list(r.bench))
    nv = conn.execute(text("update clubs set roster_version=roster_version+1 where id=:c returning roster_version"),
                      {"c": club}).scalar_one()
    return {"roster_version": nv, "xi": list(r.xi), "bench": list(r.bench)}


def assign_league(conn: Connection, club: UUID, league_id: UUID, preset_id: UUID | None) -> dict[str, Any]:
    """Use a preset in one league, or (None) go back to the main line-up there."""
    lock_resources(conn, [("club", str(club))])
    if league_id not in {lg["league_id"] for lg in my_leagues(conn, club)}:
        raise ApiError(404, Reason.NOT_FOUND, "You're not playing in that league.")
    if preset_id is None:
        conn.execute(text("delete from league_lineups where club_id=:c and league_id=:l"),
                     {"c": club, "l": league_id})
    else:
        r = _get(conn, club, preset_id)
        _check(conn, club, squad(conn, club), [str(i) for i in r.xi], [str(i) for i in r.bench])
        conn.execute(text("insert into league_lineups (club_id, league_id, preset_id) values (:c,:l,:p) "
                          "on conflict (club_id, league_id) do update set preset_id=:p, updated_at=now()"),
                     {"c": club, "l": league_id, "p": preset_id})
    return list_presets(conn, club)


def lineup_for_match(conn: Connection, club: UUID, season_id: UUID | None,
                     players: list[dict[str, Any]]) -> tuple[list[str], list[str]]:
    """The XI and bench a club takes into a fixture: the league's preset if it is still legal, else the main
    line-up, else the best legal XI within the overseas limit (the engine's own pick when that fits; if none
    exists, the invalid XI goes through and `new_match` falls back as before).
    Writes an inbox note (transactional outbox) whenever the manager's choice couldn't be used."""
    lu = conn.execute(text("select player_id, kind from lineup_members where club_id=:c order by kind, ordinal"),
                      {"c": club}).all()
    xi = [str(r.player_id) for r in lu if r.kind == "XI"]
    bench = [str(r.player_id) for r in lu if r.kind == "bench"]
    payload: dict[str, Any] = {"season_id": str(season_id)} if season_id else {}
    ov = overseas.overseas_ids(conn, club)
    if season_id is not None:
        pre = conn.execute(text(
            "select p.xi, p.bench from league_lineups ll join lineup_presets p on p.id=ll.preset_id "
            "join seasons s on s.league_id=ll.league_id where ll.club_id=:c and s.id=:s"),
            {"c": club, "s": season_id}).one_or_none()
        if pre is not None:
            px, pb = [str(i) for i in pre.xi], [str(i) for i in pre.bench]
            if not rules.problems(players, px, pb, ov):
                return px, pb
            outbox_add(conn, topic=f"club:{club}", kind="lineup.preset_unusable", resource_id=None, payload=payload)
    if rules.problems(players, xi, bench, ov):
        outbox_add(conn, topic=f"club:{club}", kind="lineup.auto", resource_id=None, payload=payload)
        if ov is not None:
            best = overseas.best_lineup(players, ov)
            if best is not None:
                return best
    return xi, bench
