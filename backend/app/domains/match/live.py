"""Live matches: server-authoritative, over-by-over, replayable.

The match is never stored as mutable state. `match_attempts` holds an immutable origin (both team
snapshots, saved plans applied) plus a private seed. State at over N is rebuilt by replaying the
origin through the match's own frozen engine with the latest accepted command per club per over, so
a tick that repeats, a worker that restarts, or a reviewer replaying the match all get the same
result. A poll resumes from a per-process over-boundary snapshot when one matches every input exactly
(see snapshots.py); a miss is a full replay, and both give the identical state. Windows are DB time: 18 s per over, 20 s at the innings break. A late worker never
catches up faster than one over per tick, and each new window is measured from now.

Commands are validated against the replayed state only. Nothing here simulates future balls for a
client, and a club can never read its opponent's commands or plan."""
import copy
import json
import secrets
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources, run_in_transaction
from app.domains.clubs.tactics import plan_for_engine
from app.domains.leagues.season_run import (
    _no_contest,
    _team,
    advance_season,
    impact_off,
    record_result,
)
from app.domains.match import conditions, feed, policy
from app.domains.match.snapshots import CACHE, SnapshotCache, chain_keys
from app.domains.players.specialisations import match_codes
from app.domains.squad import overseas
from app.engine.registry import engine_for, new_match_version
from app.workers import sweep

OVER_WINDOW_S = 18
TOSS_WINDOW_S = 15  # the first window doubles as the toss window
BREAK_WINDOW_S = 20
BAT_INTENTS = ("safe", "balanced", "attack", "adaptive")
BOWL_INTENTS = ("adaptive", "balanced", "attack", "defend", "safe")


def enabled(conn: Connection) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags "
                                  "where name='live_matches'), false)")).scalar_one())


def start_live(conn: Connection, f: Any) -> str:
    """Caller holds the season lock and the fixture row. Returns 'live' or 'no_contest'."""
    home, away = _team(conn, f["home_club_id"], f["season_id"]), _team(conn, f["away_club_id"], f["season_id"])
    if home is None or away is None:
        return _no_contest(conn, f["id"], "squad_incomplete")
    plans = [plan_for_engine(conn, f["home_club_id"], f["away_club_id"], f["season_id"]),
             plan_for_engine(conn, f["away_club_id"], f["home_club_id"], f["season_id"])]
    seed = secrets.token_hex(16)
    version = new_match_version(conn)
    origin: dict[str, Any] = {"home": home, "away": away, "plans": plans, "pitch": f.get("pitch")}
    if impact_off(conn, f["season_id"], version):
        origin["impact"] = False
    try:
        _build(origin, str(f["id"]), seed, f["stage"] != "league", version=version)
    except ValueError:
        return _no_contest(conn, f["id"], "no_legal_xi")
    conn.execute(text(
        "insert into match_attempts (fixture_id, engine_version, seed, origin, playoff, window_ends_at) "
        "values (:f,:v,:seed,cast(:o as jsonb),:p, now() + make_interval(secs => :w))"),
        {"f": f["id"], "v": version, "seed": seed, "o": json.dumps(origin),
         "p": f["stage"] != "league", "w": TOSS_WINDOW_S})
    conn.execute(text("update fixtures set status='live' where id=:f"), {"f": f["id"]})
    conn.execute(text("update fixture_clubs set live=true where fixture_id=:f"), {"f": f["id"]})
    return "live"


def _build(origin: dict[str, Any], mid: str, seed: str, playoff: bool, toss_choice: str | None = None,
           version: str = "v3") -> dict[str, Any]:
    eng = engine_for(version)
    # Impact Player off for the competition: stored in the origin only for engines that support it (v8 on).
    extra = {"impact": False} if origin.get("impact") is False else {}
    s: dict[str, Any] = eng.new_match(
        mid, copy.deepcopy(origin["home"]), copy.deepcopy(origin["away"]), seed, playoff, **extra)
    overseas.attach(s, origin["home"], origin["away"])  # origins before overseas-v1 have no lists: no change
    # The pitch published before kick-off (origins from before pitch reports have none: the engine's own draw).
    conditions.apply_pitch(eng, s, origin.get("pitch"))
    if toss_choice is not None:
        # The toss winner overrides V3's automatic preference. Starting an innings draws no random number, so
        # every later ball is the same stream the engine would have used.
        first = s["toss"] if toss_choice == "bat" else 1 - s["toss"]
        if first != s["first"]:
            s["first"], s["innings"] = first, []
            eng.start_innings(s, first)
    for side in (0, 1):
        s["teams"][side]["plan"].update(origin["plans"][side])
    return s


def _commands(conn: Connection, fid: UUID) -> dict[tuple[int, UUID], dict[str, Any]]:
    """Latest accepted revision per (over, club)."""
    rows = conn.execute(text(
        "select distinct on (over_no, club_id) over_no, club_id, command from match_commands "
        "where fixture_id=:f order by over_no, club_id, revision desc"), {"f": fid}).all()
    return {(r.over_no, r.club_id): r.command for r in rows}


def toss_choice(conn: Connection, fid: UUID) -> str | None:
    return conn.execute(text("select choice from match_tosses where fixture_id=:f"), {"f": fid}).scalar()


def _sides(conn: Connection, fid: UUID) -> tuple[UUID, UUID]:
    r = conn.execute(text("select home_club_id h, away_club_id a from fixtures where id=:f"), {"f": fid}).one()
    return r.h, r.a


def _steps(cmds: dict[tuple[int, UUID], dict[str, Any]], home: UUID, away: UUID, n: int) -> list[dict[str, Any]]:
    """The engine input for overs 0..n-1: each side's latest accepted command, keyed by side index."""
    return [{str(i): cmds[(k, c)] for i, c in enumerate((home, away)) if (k, c) in cmds} for k in range(n)]


def rebuild(origin: dict[str, Any], mid: str, seed: str, playoff: bool, toss: str | None, version: str,
            steps: list[dict[str, Any]], cache: SnapshotCache | None = CACHE) -> dict[str, Any]:
    """State after len(steps) overs. Resumes from the newest cached over-boundary snapshot whose inputs match
    exactly, else replays from ball one; both give the identical state (tests pin this for every engine)."""
    keys = chain_keys(mid, version, seed, playoff, toss, steps) if cache is not None else []
    s: dict[str, Any] | None = None
    start = 0
    for k in range(len(keys) - 1, 0, -1):
        s = cache.get(keys[k]) if cache is not None else None
        if s is not None:
            start = k
            break
    if s is None:
        s = _build(origin, mid, seed, playoff, toss, version)
    for step in steps[start:]:
        _apply(s, step, version)
    if cache is not None and start < len(steps):
        cache.put(keys[-1], s)
    return s


def replay(conn: Connection, fid: UUID, upto: int | None = None) -> tuple[dict[str, Any], dict[str, Any]]:
    a = conn.execute(text("select * from match_attempts where fixture_id=:f"), {"f": fid}).mappings().one()
    n = a["overs_done"] if upto is None else upto
    home, away = _sides(conn, fid)
    steps = _steps(_commands(conn, fid), home, away, n)
    s = rebuild(a["origin"], str(fid), a["seed"], a["playoff"], toss_choice(conn, fid), a["engine_version"], steps)
    return s, dict(a)


def _apply(s: dict[str, Any], step: dict[str, Any], version: str = "v3") -> None:
    eng = engine_for(version)
    try:
        policy.advance(eng, s, step)
    except ValueError:
        # a stored command that became illegal falls back to the standing plan and playbook
        policy.advance(eng, s, {})


def validate(s: dict[str, Any], side: int, cmd: dict[str, Any], version: str = "v3") -> None:
    """Pure validator on the replayed state, using the match's own engine rules; never simulates a ball."""
    eng = engine_for(version)
    i = eng.current(s)
    bowling = i["bowl"] == side
    intent = cmd.get("intent")
    if intent is not None and intent not in (BOWL_INTENTS if bowling else BAT_INTENTS):
        raise ApiError(422, Reason.INVALID, "That approach is not available right now.")
    bowler = cmd.get("bowler")
    if bowler is not None and (not bowling or bowler not in eng.eligible_bowlers(s)):
        raise ApiError(422, Reason.INVALID, "That bowler cannot bowl this over.")
    nxt = cmd.get("next_batter")
    if nxt is not None and (bowling or nxt not in i["remaining"]):
        raise ApiError(422, Reason.INVALID, "That batter cannot come in next.")
    imp = cmd.get("impact")
    if imp is not None:
        if s.get("impact_enabled") is False:
            raise ApiError(422, Reason.INVALID, "This competition plays without the Impact Player.")
        if overseas.blocked(s, side, str(imp.get("incoming"))):
            raise ApiError(422, Reason.INVALID, f"With {overseas.POLICY.xi_cap} overseas players in your starting "
                                                "XI, the Impact Player must be domestic.")
        try:
            eng.impact(copy.deepcopy(s), side, imp["incoming"], imp["outgoing"])
        except (ValueError, KeyError):
            raise ApiError(422, Reason.INVALID, "That impact substitution is not allowed now.") from None


def submit_command(conn: Connection, fid: UUID, club: UUID, over_no: int, cmd: dict[str, Any]) -> dict[str, Any]:
    lock_resources(conn, [("match", str(fid))])
    a = conn.execute(text("select status, overs_done, now() < window_ends_at as open from match_attempts "
                          "where fixture_id=:f"), {"f": fid}).one_or_none()
    home, away = _sides(conn, fid) if a else (None, None)
    if a is None or club not in (home, away):
        raise ApiError(404, Reason.NOT_FOUND, "Match not found.")
    if a.status != "live" or over_no != a.overs_done:
        raise ApiError(409, Reason.STALE_VERSION, "That over has already moved on.")
    if not a.open:
        raise ApiError(409, Reason.MATCH_WINDOW_CLOSED, "The decision window for this over has closed.")
    s, att = replay(conn, fid)
    validate(s, 0 if club == home else 1, cmd, att["engine_version"])
    rev = conn.execute(text("select coalesce(max(revision),0)+1 from match_commands where fixture_id=:f and "
                            "club_id=:c and over_no=:o"), {"f": fid, "c": club, "o": over_no}).scalar_one()
    conn.execute(text("insert into match_commands (fixture_id, club_id, over_no, revision, command) "
                      "values (:f,:c,:o,:r,cast(:cmd as jsonb))"),
                 {"f": fid, "c": club, "o": over_no, "r": rev, "cmd": json.dumps(cmd)})
    return {"over_no": over_no, "revision": rev}


def submit_toss(conn: Connection, fid: UUID, club: UUID, choice: str) -> dict[str, Any]:
    """The toss winner picks bat or field, once, before the first over. Anything else is refused."""
    lock_resources(conn, [("match", str(fid))])
    a = conn.execute(text("select status, overs_done, now() < window_ends_at as open from match_attempts "
                          "where fixture_id=:f"), {"f": fid}).one_or_none()
    home, away = _sides(conn, fid) if a else (None, None)
    if a is None or club not in (home, away):
        raise ApiError(404, Reason.NOT_FOUND, "Match not found.")
    if a.status != "live" or a.overs_done != 0 or toss_choice(conn, fid) is not None:
        raise ApiError(409, Reason.STALE_VERSION, "The toss is already decided.")
    if not a.open:
        raise ApiError(409, Reason.MATCH_WINDOW_CLOSED, "The toss window has closed.")
    s, _ = replay(conn, fid)
    if (home, away)[s["toss"]] != club:
        raise ApiError(403, Reason.FORBIDDEN, "Only the toss winner chooses.")
    conn.execute(text("insert into match_tosses (fixture_id, club_id, choice) values (:f,:c,:ch)"),
                 {"f": fid, "c": club, "ch": choice})
    return {"choice": choice}


def advance(conn: Connection, fid: UUID) -> str:
    """Step one over if its window has closed. Idempotent: a second call inside the new window is a no-op."""
    f = conn.execute(text("select * from fixtures where id=:f"), {"f": fid}).mappings().one_or_none()
    if f is None:
        return "skipped"
    lock_resources(conn, [("season", str(f["season_id"]))])
    lock_resources(conn, [("match", str(fid))])
    a = conn.execute(text("select status, overs_done, now() >= window_ends_at as due from match_attempts "
                          "where fixture_id=:f"), {"f": fid}).one_or_none()
    if a is None or a.status != "live" or not a.due:
        return "skipped"
    s, att = replay(conn, fid)
    k = a.overs_done
    home, away = _sides(conn, fid)
    steps = _steps(_commands(conn, fid), home, away, k + 1)
    idx = len(s["innings"]) - 1
    _apply(s, steps[k], att["engine_version"])
    # Snapshot the new over boundary so the next poll resumes here. Keyed by every input, so if this
    # transaction rolls back the entry is still exactly the state those inputs produce (derived, never truth).
    CACHE.put(chain_keys(str(fid), att["engine_version"], att["seed"], att["playoff"], toss_choice(conn, fid),
                         steps)[-1], s)
    last = s["innings"][idx]["overs"][-1]
    conn.execute(text("insert into match_overs (fixture_id, over_no, innings, bowler_id, outcomes, score) "
                      "values (:f,:o,:i,:b,cast(:out as jsonb),:sc)"),
                 {"f": fid, "o": k, "i": idx + 1, "b": last["bowler"],
                  "out": json.dumps(last["outcomes"]), "sc": last["score"]})
    if s["phase"] not in ("live", "complete"):
        # The engine could not resolve the match (for example no legal tie-break batters). Never leave it stuck:
        # close it as a no-contest, free both clubs and let the season move on.
        _no_contest(conn, fid, "unresolvable")
        conn.execute(text("update match_attempts set overs_done=:n, status='complete' where fixture_id=:f"),
                     {"n": k + 1, "f": fid})
        conn.execute(text("update fixture_clubs set live=false where fixture_id=:f"), {"f": fid})
        advance_season(conn, f["season_id"])
        return "no_contest"
    if s["phase"] == "complete":
        record_result(conn, f, s, att["seed"], "live", att["engine_version"])
        conn.execute(text("update match_attempts set overs_done=:n, status='complete' where fixture_id=:f"),
                     {"n": k + 1, "f": fid})
        conn.execute(text("update fixture_clubs set live=false where fixture_id=:f"), {"f": fid})
        advance_season(conn, f["season_id"])
        return "complete"
    wait = BREAK_WINDOW_S if k + 1 == 20 else OVER_WINDOW_S
    conn.execute(text("update match_attempts set overs_done=:n, window_ends_at = now() + make_interval(secs => :w) "
                      "where fixture_id=:f"), {"n": k + 1, "w": wait, "f": fid})
    return "advanced"


def live_due(engine: Engine, limit: int = 40) -> int:
    """Advance every live match whose window closed (one over each). Returns how many are still live."""
    ids = run_in_transaction(engine, lambda c: [r.fixture_id for r in c.execute(text(
        "select fixture_id from match_attempts where status='live' and window_ends_at <= now() "
        "order by window_ends_at limit :n"), {"n": limit})])
    for fid in ids:
        sweep.item("match.advance", fid, lambda fid=fid: run_in_transaction(  # type: ignore[misc]
            engine, lambda c: advance(c, fid)))
    return int(run_in_transaction(engine, lambda c: c.execute(text(
        "select count(*) from match_attempts where status='live'")).scalar_one()))


def view(conn: Connection, club: UUID, fid: UUID, since: int = 0) -> dict[str, Any]:
    """What one participant may see: public score, their own options and their own latest command.
    Never the seed, the opponent's commands or plan, or any future ball."""
    home, away = _sides(conn, fid) if conn.execute(
        text("select 1 from fixtures where id=:f"), {"f": fid}).first() else (None, None)
    if home is None or club not in (home, away):
        raise ApiError(404, Reason.NOT_FOUND, "Match not found.")
    a = conn.execute(text("select status, overs_done, window_ends_at, now() as server_time from match_attempts "
                          "where fixture_id=:f"), {"f": fid}).one_or_none()
    if a is None:
        raise ApiError(404, Reason.NOT_FOUND, "This match is not live.")
    side = 0 if club == home else 1
    s, att = replay(conn, fid)
    eng = engine_for(att["engine_version"])
    inn = s["innings"][-1]
    part_time = getattr(eng, "is_part_timer", lambda p: False)

    def nm(pid: str) -> dict[str, Any]:
        # Only ever called for the viewer's own players (their bowlers, batters and Impact options).
        p = (s["teams"][0]["players"] | s["teams"][1]["players"])[pid]
        return {"id": pid, "name": p["name"], "specialisations": match_codes(p)}

    out: dict[str, Any] = {
        "fixture_id": fid, "status": a.status, "over_no": a.overs_done, "window_ends_at": a.window_ends_at,
        "server_time": a.server_time, "innings": len(s["innings"]), "my_side": "bowl" if inn["bowl"] == side else "bat",
        "score": {"runs": inn["runs"], "wickets": inn["wickets"], "balls": inn["balls"],
                  "target": eng.target(s)},
        "bowlers": [], "batters": [], "impact": None, "my_command": None, "last_over": None,
        "impact_player": s.get("impact_enabled", True),
    }
    won = (home, away)[s["toss"]]
    chosen = toss_choice(conn, fid)
    # The winner's choice is private to them until play starts; the pitch and who won are public.
    out["toss"] = {"winner_club_id": won, "can_choose": bool(won == club and a.status == "live" and a.overs_done == 0
                                                             and chosen is None),
                   "pitch": s["pitch"], "choice": chosen if (won == club or a.overs_done > 0) else None}
    if s["phase"] == "complete":
        out["winner_club_id"] = None if s["winner"] is None else (home if s["winner"] == 0 else away)
        out["reason"] = s["reason"]
        out["super_overs"] = len(s.get("super_overs") or [])
    if a.status == "live":
        if inn["bowl"] == side:
            mine = s["teams"][side]["players"]
            out["bowlers"] = [nm(p) | {"overs_left": (24 - inn["bowlers"].get(p, {}).get("balls", 0)) // 6,
                                       "part_time": bool(part_time(mine[p]))}
                              for p in eng.eligible_bowlers(s)]
        else:
            out["batters"] = [nm(p) for p in inn["remaining"]]
        t = s["teams"][side]
        if s.get("impact_enabled", True) and not t["impact_used"] and inn["balls"] % 6 == 0:
            out["impact"] = {"bench": [nm(p) for p in t["bench"] if not overseas.blocked(s, side, p)],
                             "xi": [nm(p) for p in t["xi"] if p not in (inn["striker"], inn["non_striker"])]}
        c = conn.execute(text("select command from match_commands where fixture_id=:f and club_id=:c and "
                              "over_no=:o order by revision desc limit 1"),
                         {"f": fid, "c": club, "o": a.overs_done}).scalar()
        out["my_command"] = c
        left = {b["id"]: b["overs_left"] for b in out["bowlers"]}
        out["alerts"] = feed.alerts(s, side, a.overs_done, out["impact"] is not None or (
            s.get("impact_enabled", True) and not t["impact_used"]), left)
    out["feed"] = feed.public(s, str(fid), (home, away), a.status == "live", since)
    pb = s["teams"][side]["plan"].get("playbook")
    if pb:  # the viewer's own playbook only
        mine = [e for e in s.get("playbook_log") or [] if e["side"] == side]
        out["my_playbook"] = {"name": pb.get("name") or "Playbook",
                              "actions": [{"innings": e["innings"], "over": e["over"] + 1, "when": e["when"],
                                           "do": e["do"]} for e in mine[-6:]]}
    lo = conn.execute(text("select over_no, innings, outcomes, score from match_overs where fixture_id=:f "
                           "order by over_no desc limit 1"), {"f": fid}).mappings().first()
    if lo:
        out["last_over"] = {"over_no": lo["over_no"], "innings": lo["innings"], "outcomes": lo["outcomes"],
                            "score": lo["score"]}
    return out


def watch(conn: Connection, fid: UUID, since: int = 0) -> dict[str, Any]:
    """Spectator view: the public scoreboard and feed only. The caller has already checked the viewer may see
    the fixture's season. No options, commands, plans, playbooks, toss choice before play, or seed."""
    f = conn.execute(text("select home_club_id h, away_club_id a from fixtures where id=:f"), {"f": fid}).one_or_none()
    a = conn.execute(text("select status, overs_done, window_ends_at, now() as server_time from match_attempts "
                          "where fixture_id=:f"), {"f": fid}).one_or_none()
    if f is None or a is None:
        raise ApiError(404, Reason.NOT_FOUND, "This match is not live.")
    s, _ = replay(conn, fid)
    clubs = (f.h, f.a)
    out: dict[str, Any] = {
        "fixture_id": fid, "status": a.status, "over_no": a.overs_done, "window_ends_at": a.window_ends_at,
        "server_time": a.server_time, "innings": len(s["innings"]), "home_club_id": f.h, "away_club_id": f.a,
        "toss": {"winner_club_id": clubs[s["toss"]], "pitch": s["pitch"],
                 "choice": toss_choice(conn, fid) if a.overs_done > 0 else None},
        "feed": feed.public(s, str(fid), clubs, a.status == "live", since),
    }
    if s["phase"] == "complete":
        out["winner_club_id"] = None if s["winner"] is None else clubs[s["winner"]]
        out["reason"] = s["reason"]
        out["super_overs"] = len(s.get("super_overs") or [])
    return out


def scorecard(conn: Connection, club: UUID, fid: UUID) -> dict[str, Any]:
    """Full scorecard of a COMPLETED live match, for its two clubs only. Rebuilt by deterministic replay
    from the stored seed and accepted commands; nothing is exposed while the match is in progress."""
    f = conn.execute(text("select home_club_id h, away_club_id a from fixtures where id=:f"), {"f": fid}).one_or_none()
    if f is None or club not in (f.h, f.a):
        raise ApiError(404, Reason.NOT_FOUND, "Match not found.")
    st = conn.execute(text("select status from match_attempts where fixture_id=:f"), {"f": fid}).scalar()
    if st is None:
        raise ApiError(404, Reason.NOT_FOUND, "No scorecard for this match.")
    if st != "complete":
        raise ApiError(409, Reason.MATCH_LOCKED, "The scorecard is available once the match ends.")
    s, _ = replay(conn, fid)
    names = s["teams"][0]["players"] | s["teams"][1]["players"]
    clubs = (f.h, f.a)
    inns = []
    for i in s["innings"]:
        inns.append({
            "batting_club_id": clubs[i["bat"]], "runs": i["runs"], "wickets": i["wickets"], "balls": i["balls"],
            "extras": i["extras"],
            "batters": [{"id": pid, "name": names[pid]["name"], "runs": b["runs"], "balls": b["balls"],
                         "fours": b["fours"], "sixes": b["sixes"], "out": bool(b["out"]),
                         "dismissal": b.get("dismissal")} for pid, b in i["batters"].items()],
            "bowlers": [{"id": pid, "name": names[pid]["name"], "balls": b["balls"], "runs": b["runs"],
                         "wickets": b["wickets"]} for pid, b in i["bowlers"].items()],
        })
    return {"fixture_id": fid, "winner_club_id": None if s["winner"] is None else clubs[s["winner"]],
            "reason": s["reason"], "innings": inns, "super_overs": super_over_card(s, clubs)}


def super_over_card(s: dict[str, Any], clubs: tuple[Any, Any]) -> list[dict[str, Any]]:
    """Super Over balls by round and side. Only engine v8 and later record them; older engines give an empty list (their
    live view still reports how many Super Overs were needed)."""
    names = s["teams"][0]["players"] | s["teams"][1]["players"]
    balls = [e for e in s["events"] if e["type"] == "super_over"]
    out: dict[tuple[int, int], dict[str, Any]] = {}
    for e in balls:
        k = (e["round"], e["side"])
        row = out.setdefault(k, {"round": e["round"], "batting_club_id": clubs[e["side"]], "runs": 0, "wickets": 0,
                                 "balls": 0, "bowler": names[e["bowler"]]["name"], "batters": [], "outcomes": []})
        row.update(runs=e["runs"], wickets=e["wickets"], balls=e["balls"])
        row["outcomes"].append(e["outcome"])
        for pid in (e["batter"], e.get("player_out")):  # v9: a non-striker run out may not have faced a ball
            who = names[pid]["name"] if pid else None
            if who and who not in row["batters"]:
                row["batters"].append(who)
    return list(out.values())
