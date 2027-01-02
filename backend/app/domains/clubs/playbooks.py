"""Tactical playbooks: storage, choice at kick-off and the post-match action history (policy playbook-v1).

The rules themselves and how a match follows them live in app/domains/match/playbook.py (no database there).
Playbooks can be saved while the `playbooks` flag is off; matches only use them once it is on.
An opponent's playbook is never shown: the history only ever returns the caller's own club's rows."""
import json
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.domains.match.playbook import ACTIONS, POLICY, TRIGGERS, validate_rules

SCOPES = ("any", "league", "opponent")


def enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='playbooks'), false)")).scalar_one())


def catalog() -> dict[str, Any]:
    """What the editor may offer: each situation with its side, thresholds and responses."""
    return {"triggers": [{"when": k, "side": side, "at": list(ats) if ats else None, "do": list(dos)}
                         for k, (side, ats, dos) in TRIGGERS.items()],
            "fields": {k: v[0] for k, v in ACTIONS.items()}}


def _row(r: Any) -> dict[str, Any]:
    return {"id": r["id"], "name": r["name"], "rules": r["rules"], "scope": r["scope"], "scope_id": r["scope_id"],
            "scope_name": r["scope_name"], "is_default": r["is_default"], "version": r["version"],
            "updated_at": r["updated_at"]}


_SELECT = ("select p.*, case p.scope when 'league' then l.name when 'opponent' then o.name end as scope_name "
           "from club_playbooks p left join leagues l on p.scope='league' and l.id=p.scope_id "
           "left join clubs o on p.scope='opponent' and o.id=p.scope_id ")


def list_playbooks(conn: Connection, club: UUID) -> dict[str, Any]:
    rows = conn.execute(text(_SELECT + "where p.club_id=:c order by p.is_default desc, p.created_at, p.id"),
                        {"c": club}).mappings().all()
    return {"playbooks": [_row(r) for r in rows], "active": enabled(conn), "policy": POLICY.version,
            "max_playbooks": POLICY.max_playbooks, "max_rules": POLICY.max_rules, **catalog()}


def _one(conn: Connection, club: UUID, pid: UUID, lock: bool = False) -> Any:
    r = conn.execute(text(_SELECT + "where p.id=:p and p.club_id=:c" + (" for update of p" if lock else "")),
                     {"p": pid, "c": club}).mappings().one_or_none()
    if r is None:
        raise ApiError(404, Reason.NOT_FOUND, "No such playbook.")
    return r


def _check_name(name: str) -> str:
    n = " ".join((name or "").split())
    if not 1 <= len(n) <= POLICY.name_max:
        raise ApiError(422, Reason.INVALID, f"Name it in 1 to {POLICY.name_max} characters.")
    return n


def _check_rules(rules: Any) -> list[dict[str, Any]]:
    try:
        return validate_rules(rules)
    except ValueError as e:
        raise ApiError(422, Reason.INVALID, str(e)) from None


def _check_scope(conn: Connection, club: UUID, scope: str, scope_id: UUID | None) -> None:
    if scope not in SCOPES:
        raise ApiError(422, Reason.INVALID, "Use it everywhere, in one league, or against one club.")
    if scope == "any":
        if scope_id is not None:
            raise ApiError(422, Reason.INVALID, "A playbook for every match has no league or club.")
        return
    if scope_id is None:
        raise ApiError(422, Reason.INVALID, "Pick the league or club this playbook is for.")
    if scope == "league":
        ok = conn.execute(text("select 1 from season_members m join seasons s on s.id=m.season_id "
                               "where m.club_id=:c and s.league_id=:l limit 1"), {"c": club, "l": scope_id}).first()
        if ok is None:
            raise ApiError(422, Reason.INVALID, "You can only pick a league your club has joined.")
    else:
        if scope_id == club:
            raise ApiError(422, Reason.INVALID, "Pick another club.")
        if conn.execute(text("select 1 from clubs where id=:o"), {"o": scope_id}).first() is None:
            raise ApiError(422, Reason.INVALID, "No club with that name.")


def _taken(conn: Connection, club: UUID, scope: str, scope_id: UUID | None, not_id: UUID | None = None) -> None:
    if scope == "any":
        return
    hit = conn.execute(text("select 1 from club_playbooks where club_id=:c and scope=:s and scope_id=:i "
                            "and id is distinct from :n"), {"c": club, "s": scope, "i": scope_id, "n": not_id}).first()
    if hit is not None:
        raise ApiError(409, Reason.INVALID, "You already have a playbook for that "
                       + ("league." if scope == "league" else "club."))


def create(conn: Connection, club: UUID, *, name: str, rules: Any, scope: str = "any",
           scope_id: UUID | None = None, is_default: bool = False) -> dict[str, Any]:
    """Caller holds the club lock, so the count check and the insert can't race."""
    n = _check_name(name)
    rs = _check_rules(rules)
    _check_scope(conn, club, scope, scope_id)
    if is_default and scope != "any":
        raise ApiError(422, Reason.INVALID, "Only a playbook for every match can be the default.")
    count = conn.execute(text("select count(*) from club_playbooks where club_id=:c"), {"c": club}).scalar_one()
    if count >= POLICY.max_playbooks:
        raise ApiError(422, Reason.INVALID, f"You can keep up to {POLICY.max_playbooks} playbooks.")
    _taken(conn, club, scope, scope_id)
    first_any = scope == "any" and conn.execute(text(
        "select not exists (select 1 from club_playbooks where club_id=:c and is_default)"), {"c": club}).scalar_one()
    if is_default or first_any:
        conn.execute(text("update club_playbooks set is_default=false, version=version+1, updated_at=now() "
                          "where club_id=:c and is_default"), {"c": club})
    pid = conn.execute(text(
        "insert into club_playbooks (club_id, name, rules, scope, scope_id, is_default, policy_version) "
        "values (:c,:n,cast(:r as jsonb),:s,:i,:d,:pv) returning id"),
        {"c": club, "n": n, "r": json.dumps(rs), "s": scope, "i": scope_id, "d": bool(is_default or first_any),
         "pv": POLICY.version}).scalar_one()
    return _row(_one(conn, club, pid))


def update(conn: Connection, club: UUID, pid: UUID, *, expected_version: int, name: str, rules: Any,
           scope: str, scope_id: UUID | None) -> dict[str, Any]:
    cur = _one(conn, club, pid, lock=True)
    if cur["version"] != expected_version:
        raise ApiError(409, Reason.STALE_VERSION, "This playbook changed. Reload and try again.",
                       details={"version": cur["version"]})
    n = _check_name(name)
    rs = _check_rules(rules)
    _check_scope(conn, club, scope, scope_id)
    if cur["is_default"] and scope != "any":
        raise ApiError(422, Reason.INVALID, "Make another playbook the default before limiting this one.")
    _taken(conn, club, scope, scope_id, not_id=pid)
    conn.execute(text("update club_playbooks set name=:n, rules=cast(:r as jsonb), scope=:s, scope_id=:i, "
                      "policy_version=:pv, version=version+1, updated_at=now() where id=:p"),
                 {"n": n, "r": json.dumps(rs), "s": scope, "i": scope_id, "pv": POLICY.version, "p": pid})
    return _row(_one(conn, club, pid))


def duplicate(conn: Connection, club: UUID, pid: UUID) -> dict[str, Any]:
    src = _one(conn, club, pid)
    name = (src["name"][: POLICY.name_max - 5] + " copy").strip()
    return create(conn, club, name=name, rules=src["rules"])  # a copy is for every match and not the default


def delete(conn: Connection, club: UUID, pid: UUID) -> dict[str, Any]:
    cur = _one(conn, club, pid, lock=True)
    conn.execute(text("delete from club_playbooks where id=:p"), {"p": pid})
    if cur["is_default"]:  # hand the default to the oldest remaining playbook for every match, if any
        conn.execute(text(
            "update club_playbooks set is_default=true, version=version+1, updated_at=now() where id = "
            "(select id from club_playbooks where club_id=:c and scope='any' order by created_at, id limit 1)"),
            {"c": club})
    return list_playbooks(conn, club)


def set_default(conn: Connection, club: UUID, pid: UUID) -> dict[str, Any]:
    cur = _one(conn, club, pid, lock=True)
    if cur["scope"] != "any":
        raise ApiError(422, Reason.INVALID, "Only a playbook for every match can be the default.")
    if not cur["is_default"]:
        conn.execute(text("update club_playbooks set is_default=false, version=version+1, updated_at=now() "
                          "where club_id=:c and is_default"), {"c": club})
        conn.execute(text("update club_playbooks set is_default=true, version=version+1, updated_at=now() "
                          "where id=:p"), {"p": pid})
    return list_playbooks(conn, club)


def for_match(conn: Connection, club: UUID, opponent: UUID, season_id: UUID | None) -> dict[str, Any] | None:
    """The playbook a club takes into a match (copied into the origin): for this opponent, else for this league,
    else the default. None while the flag is off or the club has none."""
    if not enabled(conn):
        return None
    league = None
    if season_id is not None:
        league = conn.execute(text("select league_id from seasons where id=:s"), {"s": season_id}).scalar()
    r = conn.execute(text(
        "select id, name, rules from club_playbooks where club_id=:c and ("
        "(scope='opponent' and scope_id=:o) or (scope='league' and scope_id=:l) or is_default) "
        "order by case when scope='opponent' then 0 when scope='league' then 1 else 2 end limit 1"),
        {"c": club, "o": opponent, "l": league}).one_or_none()
    if r is None or not r.rules:
        return None
    return {"version": POLICY.version, "id": str(r.id), "name": r.name, "rules": validate_rules(r.rules)}


def record(conn: Connection, f: Any, s: dict[str, Any]) -> None:
    """Store each club's playbook actions from a finished match. Same transaction as the result."""
    log = s.get("playbook_log") or []
    if not log:
        return
    clubs = (f["home_club_id"], f["away_club_id"])
    seq = {0: 0, 1: 0}
    for e in log:
        side = int(e["side"])
        pb = s["teams"][side]["plan"].get("playbook") or {}
        detail = {k: e[k] for k in ("bowler", "impact") if k in e}
        conn.execute(text(
            "insert into match_playbook_actions (fixture_id, club_id, seq, playbook_id, playbook_name, innings, "
            "over_no, rule_index, trigger, threshold, action, detail) values (:f,:c,:q,:p,:n,:i,:o,:r,:t,:a,:d,"
            "cast(:x as jsonb))"),
            {"f": f["id"], "c": clubs[side], "q": seq[side], "p": pb.get("id"), "n": pb.get("name") or "Playbook",
             "i": e["innings"], "o": e["over"], "r": e["rule"], "t": e["when"], "a": e.get("at"), "d": e["do"],
             "x": json.dumps(detail)})
        seq[side] += 1


def _names(conn: Connection, ids: set[str]) -> dict[str, str]:
    if not ids:
        return {}
    rows = conn.execute(text("select id::text, name from players where id::text = any(:i)"), {"i": list(ids)})
    return {r.id: r.name for r in rows}


def history(conn: Connection, club: UUID, fixture_id: UUID) -> dict[str, Any]:
    """The caller's own playbook actions in one finished match (never the opponent's)."""
    f = conn.execute(text("select home_club_id, away_club_id, status from fixtures where id=:f"),
                     {"f": fixture_id}).one_or_none()
    if f is None or club not in (f.home_club_id, f.away_club_id):
        raise ApiError(404, Reason.NOT_FOUND, "No such match.")
    rows = conn.execute(text("select * from match_playbook_actions where fixture_id=:f and club_id=:c order by seq"),
                        {"f": fixture_id, "c": club}).mappings().all()
    ids: set[str] = set()
    for r in rows:
        d = r["detail"] or {}
        ids.update(x for x in (d.get("bowler"), (d.get("impact") or {}).get("incoming"),
                               (d.get("impact") or {}).get("outgoing")) if x)
    names = _names(conn, ids)
    out = []
    for r in rows:
        d = r["detail"] or {}
        item: dict[str, Any] = {"innings": r["innings"], "over": r["over_no"] + 1, "rule": r["rule_index"] + 1,
                                "when": r["trigger"], "at": r["threshold"], "do": r["action"]}
        if d.get("bowler"):
            item["bowler"] = names.get(d["bowler"], "Player")
        if d.get("impact"):
            item["incoming"] = names.get(d["impact"]["incoming"], "Player")
            item["outgoing"] = names.get(d["impact"]["outgoing"], "Player")
        out.append(item)
    return {"fixture_id": fixture_id, "status": f.status,
            "playbook": rows[0]["playbook_name"] if rows else None, "actions": out}
