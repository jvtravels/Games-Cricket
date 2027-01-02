"""Post-match analysis (spec 18, policy `analysis-v1`). Read-only, derived on request from a COMPLETED match.

Source of truth, in order:
1. A live match: deterministic replay of its attempt (seed and accepted commands), as the scorecard does.
2. An automatic match with a stored private origin (engine v8 and later): replay from that origin. The replay
   must give exactly the stored totals, otherwise it is not used.
3. Anything older: the stored facts only (`player_match_stats`, `match_phase_splits`), `detail = "totals"`.

Rules kept here:
- Only the two clubs in the fixture can read it, only once it is finished.
- Facts, not advice (founder decision 2027-01-01, "competitive, not easy"): no recommended picks or plans. Turning
  points are overs that meet a stated rule, with no claim about why they happened (PRD MI-03).
- Each club sees its own tactics only: its own intents, bowlers, substitutions and playbook actions, never the
  opponent's (PRD MI-05). Seed, origin and engine internals never leave the server.
- Nothing here changes a match, writes a row or draws a random number."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.domains.match.policy import PHASES, phase_of
from app.domains.players.career import AWARDS, match_score

POLICY = "analysis-v1"
EXTRAS = ("wide", "no-ball")
BIG_OVER_RUNS = 15
BURST_WICKETS = 2
TURNING_RULE = f"Overs with {BIG_OVER_RUNS} or more runs, or {BURST_WICKETS} or more wickets."
MAX_TURNING = 6
DONE = ("completed", "no_contest")


def _overs(balls: int) -> str:
    return f"{balls // 6}.{balls % 6}"


def _rate(runs: int, balls: int) -> float | None:
    return round(runs * 6 / balls, 2) if balls else None


def _fixture(conn: Connection, club: UUID, fid: UUID) -> Any:
    f = conn.execute(text(
        "select f.id, f.season_id, f.stage, f.status, f.home_club_id, f.away_club_id, f.scheduled_at, "
        "h.name home_name, a.name away_name, m.outcome, m.reason, m.winner_club_id, m.engine_version, m.seed, "
        "m.origin, m.home_runs, m.home_wickets, m.home_balls, m.away_runs, m.away_wickets, m.away_balls "
        "from fixtures f join clubs h on h.id=f.home_club_id join clubs a on a.id=f.away_club_id "
        "left join matches m on m.fixture_id=f.id where f.id=:f"), {"f": fid}).mappings().one_or_none()
    if f is None or club not in (f["home_club_id"], f["away_club_id"]):
        raise ApiError(404, Reason.NOT_FOUND, "Match not found.")
    if f["status"] not in DONE or f["outcome"] is None:
        raise ApiError(409, Reason.MATCH_LOCKED, "The analysis is available once the match ends.")
    return f


def _replayed(conn: Connection, f: Any) -> dict[str, Any] | None:
    """The final engine state, or None when it cannot be rebuilt exactly."""
    from app.domains.match import (  # live imports season_run; keep this module import-light
        live,
        policy,
    )
    from app.engine.registry import engine_for
    if f["outcome"] == "no_contest":
        return None
    st = conn.execute(text("select status from match_attempts where fixture_id=:f"), {"f": f["id"]}).scalar()
    if st == "complete":
        s, _ = live.replay(conn, f["id"])
    elif st is None and f["origin"] is not None:
        s = live._build(f["origin"], str(f["id"]), f["seed"], f["stage"] != "league", version=f["engine_version"])
        policy.play(engine_for(f["engine_version"]), s)
    else:
        return None
    main = _main(s)
    if len(main) != 2:
        return None
    got = {side: (inn["runs"], inn["wickets"]) for side, inn in main.items()}
    if got != {0: (f["home_runs"], f["home_wickets"]), 1: (f["away_runs"], f["away_wickets"])}:
        return None  # never show figures that disagree with the recorded result
    return s


def _main(s: dict[str, Any]) -> dict[int, dict[str, Any]]:
    """Batting side -> its (first) innings. A Super Over is not an innings here."""
    out: dict[int, dict[str, Any]] = {}
    for inn in s.get("innings") or []:
        out.setdefault(inn["bat"], inn)
    return out


def _innings(s: dict[str, Any], n: int, inn: dict[str, Any], names: dict[str, Any], clubs: tuple[Any, Any],
             target: int | None) -> dict[str, Any]:
    """Everything for one innings from its delivery events. `n` is the 1-based innings index the engine stamps."""
    evs = [e for e in s["events"] if e.get("type") == "delivery" and e.get("innings") == n]

    def nm(p: str) -> str:
        return str(names[p]["name"]) if p in names else "Unknown"
    bowl: dict[str, dict[str, int]] = {}
    ex = {"wides": 0, "no_balls": 0, "byes": 0, "leg_byes": 0}
    phases: dict[str, dict[str, Any]] = {name: {"phase": name, "runs": 0, "wickets": 0, "balls": 0, "boundaries": 0, "dots": 0}
              for name, _lo, _hi in PHASES}
    overs: dict[int, dict[str, Any]] = {}
    fow: list[dict[str, Any]] = []
    how_out: dict[str, dict[str, Any]] = {}
    parts: list[dict[str, Any]] = [{"members": [], "runs": 0, "balls": 0, "unbroken": True}]
    r0 = w0 = 0
    for e in evs:
        runs, wkts = e["runs"] - r0, e["wickets"] - w0
        r0, w0 = e["runs"], e["wickets"]
        v = e["outcome"]
        legal = v not in EXTRAS
        over = (e["ball"] - 1) // 6 if legal else e["ball"] // 6
        over = min(max(over, 0), 19)
        b = bowl.setdefault(e["bowler"], {"balls": 0, "runs": 0, "wickets": 0, "wides": 0, "no_balls": 0, "dots": 0})
        if v == "wide":
            ex["wides"] += runs
            b["wides"] += 1
        elif v == "no-ball":
            ex["no_balls"] += 1
            b["no_balls"] += 1
        elif v == "B":
            ex["byes"] += runs
        elif v == "LB":
            ex["leg_byes"] += runs
        b["runs"] += runs if v not in ("B", "LB") else 0
        b["balls"] += 1 if legal else 0
        b["dots"] += 1 if legal and runs == 0 else 0
        ph = phases[phase_of(over)]
        ph["runs"] += runs
        ph["wickets"] += wkts
        ph["balls"] += 1 if legal else 0
        ph["boundaries"] += 1 if v in (4, 6) else 0
        ph["dots"] += 1 if legal and runs == 0 else 0
        o = overs.setdefault(over, {"over": over + 1, "bowler": nm(e["bowler"]), "runs": 0, "wickets": 0,
                                    "start": e["runs"] - runs, "start_balls": e["ball"] - (1 if legal else 0)})
        o["runs"] += runs
        o["wickets"] += wkts
        o["total"], o["total_wickets"], o["end_balls"] = e["runs"], e["wickets"], e["ball"]
        p = parts[-1]
        for who in (e["batter"], e.get("player_out")):
            if who and who not in p["members"]:
                p["members"].append(who)
        p["runs"] += runs
        p["balls"] += 1 if legal else 0
        if v == "W":
            out_id = e.get("player_out") or e["batter"]
            dismissal = e.get("dismissal") or "out"
            by = None if dismissal == "run out" else nm(e["bowler"])
            how_out[out_id] = {"dismissal": dismissal, "bowler": by}
            w = {"wicket": e["wickets"], "runs": e["runs"], "over": _overs(e["ball"]), "player": nm(out_id),
                 "dismissal": dismissal, "bowler": by, "phase": phase_of(over)}
            if target is not None:
                w["needed"] = max(0, target - e["runs"])
                w["balls_left"] = max(0, 120 - e["ball"])
            fow.append(w)
            p["unbroken"] = False
            survivors = [m for m in p["members"] if m != out_id]
            parts.append({"members": survivors[-1:], "runs": 0, "balls": 0, "unbroken": True})
    if len(parts) > 1 and parts[-1]["balls"] == 0 and parts[-1]["runs"] == 0:
        parts.pop()  # the innings ended on a wicket: no partnership after it
    bowlers = []
    for pid, st in inn["bowlers"].items():
        d = bowl.get(pid, {})
        bowlers.append({"id": pid, "name": nm(pid), "balls": st["balls"], "overs": _overs(st["balls"]),
                        "runs": st["runs"], "wickets": st["wickets"], "economy": _rate(st["runs"], st["balls"]),
                        "dots": d.get("dots", 0), "wides": d.get("wides", 0), "no_balls": d.get("no_balls", 0)})
    batters = []
    for pid, st in inn["batters"].items():
        h = how_out.get(pid, {})
        batters.append({"id": pid, "name": nm(pid), "runs": st["runs"], "balls": st["balls"], "fours": st["fours"],
                        "sixes": st["sixes"], "strike_rate": round(st["runs"] * 100 / st["balls"], 1) if st["balls"]
                        else None, "out": bool(st["out"]), "dismissal": st.get("dismissal"),
                        "bowler": h.get("bowler")})
    order = s["teams"][inn["bat"]].get("order") or []
    seen = set(inn["batters"])
    # Openers are known from the batting order even when one faced no ball in the first partnership. Any other
    # partner who never faced stays unnamed rather than guessed.
    first = parts[0]["members"] if parts else []
    if len(first) == 1 and first[0] in order[:2]:
        other = next(p for p in order[:2] if p != first[0])
        if other in seen:
            first.append(other)
    prog = []
    for k in sorted(overs):
        o = overs[k]
        row = {"over": o["over"], "bowler": o["bowler"], "runs": o["runs"], "wickets": o["wickets"],
               "total": o["total"], "total_wickets": o["total_wickets"],
               "run_rate": _rate(o["total"], o["end_balls"]), "required_rate": None}
        if target is not None:
            left = 120 - o["start_balls"]
            row["required_rate"] = _rate(max(0, target - o["start"]), left) if left > 0 else None
        prog.append(row)
    return {
        "batting_club_id": clubs[inn["bat"]], "runs": inn["runs"], "wickets": inn["wickets"], "balls": inn["balls"],
        "overs": _overs(inn["balls"]), "run_rate": _rate(inn["runs"], inn["balls"]), "target": target,
        "extras": inn["extras"], "extras_detail": ex, "batters": batters,
        "did_not_bat": [nm(p) for p in order if p not in seen],
        "bowlers": bowlers,
        "phases": [dict(v, run_rate=_rate(v["runs"], v["balls"])) for v in phases.values()],
        "fall_of_wickets": fow,
        "partnerships": [{"wicket": k + 1, "batters": [nm(m) for m in p["members"]], "runs": p["runs"],
                          "balls": p["balls"], "unbroken": p["unbroken"]} for k, p in enumerate(parts)],
        "progression": prog,
    }


def _turning(innings: list[dict[str, Any]], names_by_club: dict[Any, str]) -> list[dict[str, Any]]:
    """Overs that meet TURNING_RULE, the largest first (wickets weigh as 10 runs for ranking only), then shown in
    match order. Facts only: runs, wickets, score and, in a chase, the required rate before and after."""
    found = []
    for n, inn in enumerate(innings, 1):
        for k, o in enumerate(inn["progression"]):
            after = inn["progression"][k + 1]["required_rate"] if k + 1 < len(inn["progression"]) else None
            if o["runs"] >= BIG_OVER_RUNS or o["wickets"] >= BURST_WICKETS:
                found.append({"innings": n, "over": o["over"], "batting": names_by_club[inn["batting_club_id"]],
                              "batting_club_id": inn["batting_club_id"], "bowler": o["bowler"], "runs": o["runs"],
                              "wickets": o["wickets"], "score": f"{o['total']}/{o['total_wickets']}",
                              "required_before": o["required_rate"], "required_after": after,
                              "_rank": o["runs"] + 10 * o["wickets"]})
    top = sorted(found, key=lambda t: (-t["_rank"], t["innings"], t["over"]))[:MAX_TURNING]
    for t in top:
        del t["_rank"]
    return sorted(top, key=lambda t: (t["innings"], t["over"]))


def _tactics(s: dict[str, Any], side: int, innings_by_side: dict[int, int], names: dict[str, Any]) -> dict[str, Any]:
    """The viewer's own instructions as they were in effect each over and what followed. Never the opponent's."""
    rows: dict[tuple[int, int], dict[str, Any]] = {}
    prev: dict[int, tuple[int, int]] = {}
    mine_bat, mine_bowl = innings_by_side.get(side), innings_by_side.get(1 - side)
    for e in s["events"]:
        if e.get("type") != "delivery" or e.get("innings") not in (mine_bat, mine_bowl):
            continue
        n = e["innings"]
        r0, w0 = prev.get(n, (0, 0))
        runs, wkts = e["runs"] - r0, e["wickets"] - w0
        prev[n] = (e["runs"], e["wickets"])
        legal = e["outcome"] not in EXTRAS
        over = min(max((e["ball"] - 1) // 6 if legal else e["ball"] // 6, 0), 19)
        batting = n == mine_bat
        row = rows.setdefault((n, over), {
            "innings": n, "over": over + 1, "role": "bat" if batting else "bowl",
            "intent": e["bat_intent"] if batting else e["bowl_intent"],
            "bowler": None if batting else names.get(e["bowler"], {}).get("name"),
            "runs": 0, "wickets": 0})
        row["runs"] += runs
        row["wickets"] += wkts
    overs = [rows[k] for k in sorted(rows)]
    groups: dict[tuple[str, str], dict[str, Any]] = {}
    for o in overs:
        g = groups.setdefault((o["role"], o["intent"]), {"role": o["role"], "intent": o["intent"], "overs": 0,
                                                          "runs": 0, "wickets": 0})
        g["overs"] += 1
        g["runs"] += o["runs"]
        g["wickets"] += o["wickets"]
    by_intent = [dict(g, runs_per_over=round(g["runs"] / g["overs"], 2)) for g in groups.values()]
    subs = [{"incoming": names.get(e["incoming"], {}).get("name"), "outgoing": names.get(e["outgoing"], {}).get("name")}
            for e in s["events"] if e.get("type") == "impact" and e.get("side") == side]
    plays = [e for e in s.get("playbook_log") or [] if e.get("side") == side]
    return {"overs": overs, "by_intent": sorted(by_intent, key=lambda g: (g["role"], -g["overs"], g["intent"])),
            "impact": subs, "playbook_actions": len(plays)}


def _history(conn: Connection, f: Any, pids: list[str]) -> dict[str, dict[str, Any]]:
    """Each player's record in completed matches BEFORE this one (the expectation for their role)."""
    if not pids:
        return {}
    rows = conn.execute(text(
        "select p.player_id::text pid, count(*) matches, count(*) filter (where p.batted) innings, "
        "coalesce(sum(p.runs),0) runs, coalesce(sum(p.balls),0) balls, coalesce(sum(p.bowl_balls),0) bowl_balls, "
        "coalesce(sum(p.bowl_runs),0) bowl_runs, coalesce(sum(p.wickets),0) wickets "
        "from player_match_stats p join fixtures x on x.id=p.fixture_id "
        "where p.player_id = any(cast(:ids as uuid[])) and (x.scheduled_at, x.id) < (:at, :f) group by p.player_id"),
        {"ids": pids, "at": f["scheduled_at"], "f": f["id"]}).mappings()
    return {r["pid"]: dict(r) for r in rows}


def _players(conn: Connection, f: Any, lines: list[dict[str, Any]], roles: dict[str, str | None]) -> list[dict[str, Any]]:
    """Own players: this match against their own record before it. Role is the squad role; no verdicts."""
    hist = _history(conn, f, [str(r["pid"]) for r in lines])
    out = []
    for r in lines:
        h = hist.get(str(r["pid"]))
        before = None
        if h and h["matches"]:
            before = {"matches": h["matches"],
                      "runs_per_innings": round(h["runs"] / h["innings"], 1) if h["innings"] else None,
                      "strike_rate": round(h["runs"] * 100 / h["balls"], 1) if h["balls"] else None,
                      "wickets_per_match": round(h["wickets"] / h["matches"], 2),
                      "economy": _rate(h["bowl_runs"], h["bowl_balls"])}
        out.append({"id": str(r["pid"]), "name": r["name"], "role": roles.get(str(r["pid"])),
                    "batted": r["batted"], "runs": r["runs"], "balls": r["balls"],
                    "strike_rate": round(r["runs"] * 100 / r["balls"], 1) if r["balls"] else None,
                    "out": r["out"], "bowl_balls": r["bowl_balls"], "bowl_overs": _overs(r["bowl_balls"]),
                    "bowl_runs": r["bowl_runs"], "wickets": r["wickets"],
                    "economy": _rate(r["bowl_runs"], r["bowl_balls"]),
                    "impact_score": match_score(r["runs"], r["bowl_balls"], r["bowl_runs"], r["wickets"], r["won"]),
                    "potm": r["potm"], "before": before})
    return sorted(out, key=lambda p: -p["impact_score"])


def _lines(conn: Connection, fid: UUID) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(text(
        "select p.player_id pid, p.club_id, pl.name, pl.role, p.batted, p.runs, p.balls, p.fours, p.sixes, p.out, "
        "p.dismissal, p.bowl_balls, p.bowl_runs, p.wickets, p.won, p.potm, p.bat_pos "
        "from player_match_stats p join players pl on pl.id=p.player_id where p.fixture_id=:f "
        "order by p.bat_pos nulls last, pl.name, p.player_id"), {"f": fid}).mappings()]


def _edges(innings: list[dict[str, Any]], me: Any) -> list[dict[str, Any]]:
    """Strengths and weaknesses as facts: each phase, your innings against theirs."""
    mine = next((i for i in innings if i["batting_club_id"] == me), None)
    theirs = next((i for i in innings if i["batting_club_id"] != me), None)
    if mine is None or theirs is None:
        return []
    out = []
    for a, b in zip(mine["phases"], theirs["phases"], strict=True):
        you = {k: a[k] for k in ("runs", "wickets", "balls", "boundaries", "dots")}
        them = {k: b[k] for k in ("runs", "wickets", "balls", "boundaries", "dots")}
        out.append({"phase": a["phase"], "you": you, "them": them, "run_margin": a["runs"] - b["runs"],
                    "wicket_margin": b["wickets"] - a["wickets"]})
    return out


def _summary(f: Any, lines: list[dict[str, Any]], innings: list[dict[str, Any]]) -> dict[str, Any]:
    def top_bat(club: Any) -> dict[str, Any] | None:
        c = [r for r in lines if r["club_id"] == club and r["batted"]]
        r = min(c, key=lambda r: (-r["runs"], r["balls"], r["name"]), default=None)
        return None if r is None else {"id": str(r["pid"]), "name": r["name"], "runs": r["runs"], "balls": r["balls"]}

    def top_bowl(club: Any) -> dict[str, Any] | None:
        c = [r for r in lines if r["club_id"] == club and r["bowl_balls"]]
        r = min(c, key=lambda r: (-r["wickets"], r["bowl_runs"], r["name"]), default=None)
        return None if r is None else {"id": str(r["pid"]), "name": r["name"], "wickets": r["wickets"],
                                       "runs": r["bowl_runs"], "overs": _overs(r["bowl_balls"])}
    pm = next((r for r in lines if r["potm"]), None)
    names = {f["home_club_id"]: f["home_name"], f["away_club_id"]: f["away_name"]}
    return {
        "winner_club_id": f["winner_club_id"], "outcome": f["outcome"], "result": f["reason"],
        "scores": [{"club_id": i["batting_club_id"], "name": names[i["batting_club_id"]],
                    "score": f"{i['runs']}/{i['wickets']}", "overs": i["overs"]} for i in innings],
        "decisive": [{"club_id": c, "name": names[c], "top_batter": top_bat(c), "top_bowler": top_bowl(c)}
                     for c in (f["home_club_id"], f["away_club_id"])],
        "player_of_the_match": None if pm is None else {
            "id": str(pm["pid"]), "name": pm["name"], "club_id": pm["club_id"],
            "score": match_score(pm["runs"], pm["bowl_balls"], pm["bowl_runs"], pm["wickets"], pm["won"]),
            "rubric": AWARDS.version,
            "rule": (f"Runs, plus {AWARDS.wicket} per wicket, plus runs saved below a run a ball, plus "
                     f"{AWARDS.fifty_bonus} for 50 ({AWARDS.hundred_bonus} for 100), {AWARDS.haul_bonus} for 3 "
                     f"or more wickets and {AWARDS.win_bonus} on the winning side. Ties: more wickets, then more "
                     "runs.")},
    }


def _stored_phase(name: str, r: Any) -> dict[str, Any]:
    v = {k: int((r or {}).get(k) or 0) for k in ("runs", "wickets", "balls", "boundaries", "dots")}
    return {"phase": name, **v, "run_rate": _rate(v["runs"], v["balls"])}


def _from_totals(conn: Connection, f: Any, lines: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Innings rebuilt from stored facts when the match cannot be replayed."""
    splits = conn.execute(text(
        "select club_id, phase, sum(balls) balls, sum(runs) runs, sum(wickets) wickets, sum(boundaries) boundaries, "
        "sum(dots) dots from match_phase_splits where fixture_id=:f group by club_id, phase"),
        {"f": f["id"]}).mappings().all()
    out = []
    # Stored totals do not say who batted first, so home is listed first and no target is claimed.
    for bat, bowl, k in ((f["home_club_id"], f["away_club_id"], "home"), (f["away_club_id"], f["home_club_id"], "away")):
        runs, wkts, balls = f[f"{k}_runs"], f[f"{k}_wickets"], f[f"{k}_balls"]
        bl = [r for r in lines if r["club_id"] == bat and r["batted"]]
        bw = [r for r in lines if r["club_id"] == bowl and r["bowl_balls"]]
        ph: dict[str, Any] = {r["phase"]: dict(r) for r in splits if r["club_id"] == bat}
        out.append({
            "batting_club_id": bat, "runs": runs, "wickets": wkts, "balls": balls, "overs": _overs(balls),
            "run_rate": _rate(runs, balls), "target": None,
            "extras": max(0, runs - sum(r["runs"] for r in bl)), "extras_detail": None,
            "batters": [{"id": str(r["pid"]), "name": r["name"], "runs": r["runs"], "balls": r["balls"],
                         "fours": r["fours"], "sixes": r["sixes"],
                         "strike_rate": round(r["runs"] * 100 / r["balls"], 1) if r["balls"] else None,
                         "out": r["out"], "dismissal": r["dismissal"], "bowler": None} for r in bl],
            "did_not_bat": [],
            "bowlers": [{"id": str(r["pid"]), "name": r["name"], "balls": r["bowl_balls"],
                         "overs": _overs(r["bowl_balls"]), "runs": r["bowl_runs"], "wickets": r["wickets"],
                         "economy": _rate(r["bowl_runs"], r["bowl_balls"]), "dots": None, "wides": None,
                         "no_balls": None} for r in bw],
            "phases": [_stored_phase(name, ph.get(name)) for name, _lo, _hi in PHASES],
            "fall_of_wickets": [], "partnerships": [], "progression": [],
        })
    return out


def analysis(conn: Connection, club: UUID, fid: UUID) -> dict[str, Any]:
    f = _fixture(conn, club, fid)
    clubs = (f["home_club_id"], f["away_club_id"])
    side = 0 if club == clubs[0] else 1
    lines = _lines(conn, fid)
    names_by_club = {clubs[0]: f["home_name"], clubs[1]: f["away_name"]}
    s = _replayed(conn, f)
    if s is None:
        innings = _from_totals(conn, f, lines)
        tactics: dict[str, Any] = {"overs": [], "by_intent": [], "impact": [], "playbook_actions": 0}
        turning: list[dict[str, Any]] = []
        detail = "totals"
    else:
        names = s["teams"][0]["players"] | s["teams"][1]["players"]
        main = _main(s)
        idx: dict[int, int] = {}  # batting side -> 1-based innings index of its main innings
        for n, inn in enumerate(s["innings"], 1):
            idx.setdefault(inn["bat"], n)
        first = min(idx, key=lambda b: idx[b])
        innings = []
        for bat in sorted(idx, key=lambda b: idx[b]):
            target = main[first]["runs"] + 1 if bat != first else None
            innings.append(_innings(s, idx[bat], main[bat], names, clubs, target))
        tactics = _tactics(s, side, idx, names)
        turning = _turning(innings, names_by_club)
        detail = "full"
    roles = {str(r["pid"]): r["role"] for r in lines}
    mine = [r for r in lines if r["club_id"] == club]
    return {
        "fixture_id": fid, "policy": POLICY, "detail": detail,
        "home_club_id": clubs[0], "away_club_id": clubs[1], "home_name": f["home_name"], "away_name": f["away_name"],
        "summary": _summary(f, lines, innings) if f["outcome"] != "no_contest" else _summary(f, [], []),
        "innings": innings if f["outcome"] != "no_contest" else [],
        "turning_points": turning, "turning_rule": TURNING_RULE,
        "tactics": tactics, "players": _players(conn, f, mine, roles),
        "phase_edges": _edges(innings, club),
    }


def history(conn: Connection, club: UUID, before: Any = None, limit: int = 20) -> list[dict[str, Any]]:
    """The club's completed matches, newest first, keyset-paged by kick-off time. Every completed match stays here."""
    from app.domains.leagues.schedule import _KIT, _RES, _with_badges
    kit = ", ".join(f"{t}.{k} as {side}_{k}" for t, side in (("h", "home"), ("a", "away")) for k in _KIT)
    rows = conn.execute(text(
        "select f.id, f.season_id, l.name as league_name, f.stage, f.round, f.home_club_id, f.away_club_id, "
        "h.name as home_name, a.name as away_name, " + kit + ", f.scheduled_at, f.status, f.pitch, " + _RES + ", "
        "case when m.outcome='no_contest' then 'none' "
        "when exists (select 1 from match_attempts t where t.fixture_id=f.id and t.status='complete') "
        "or m.origin is not null then 'full' else 'totals' end as analysis "
        "from fixtures f join seasons s on s.id=f.season_id join leagues l on l.id=s.league_id "
        "join clubs h on h.id=f.home_club_id join clubs a on a.id=f.away_club_id "
        "join matches m on m.fixture_id=f.id "
        "where (f.home_club_id=:c or f.away_club_id=:c) and f.status in ('completed','no_contest') "
        "and (cast(:b as timestamptz) is null or f.scheduled_at < :b) "
        "order by f.scheduled_at desc, f.id desc limit :n"), {"c": club, "b": before, "n": limit}).mappings()
    return [_with_badges(dict(r)) for r in rows]
