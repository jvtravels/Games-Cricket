"""Playing fixtures, standings, playoffs, completion and rewards.

Until live decisions (Phase 5) every fixture is played by the server at its scheduled time with the
frozen V3 engine and each club's saved lineup ("caretaker" mode, `mode='auto'`). The seed is drawn
at play time from the OS CSPRNG, stored privately and never exposed or logged. A fixture is played
at most once: status flips under the season lock and `matches` is immutable.

Standings: win 2, tie 1, no-contest 1 each. NRR = 6*RF/BF - 6*RA/BA compared as exact fractions.
Order: points, NRR, wins, club UUID. Playoffs: top 2 -> final (4 clubs); top 4 -> 1v4, 2v3, final."""
import copy
import json
import secrets
from fractions import Fraction
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.core.errors import ApiError, Reason
from app.db import lock_resources, run_in_transaction
from app.domains.clubs import playbooks
from app.domains.clubs.tactics import plan_for_engine
from app.domains.leagues.schedule import _place, matchdays
from app.domains.match import conditions, policy
from app.domains.opposition import splits
from app.domains.players import career, form
from app.domains.squad import overseas
from app.domains.wallet.ledger import Entry, ensure_club_accounts, post, system_account
from app.engine.registry import engine_for, new_match_version
from app.workers import sweep
from app.workers.queue import outbox_add

ENGINE_VERSION = "v3"
REWARDS = {4: (150, 60, 20), 6: (250, 100, 30), 8: (350, 150, 40), 10: (500, 200, 50)}  # lakh
REWARD_CAP_30D = 3          # anti-farming: at most 3 paid seasons per club per rolling 30 days
TERMINAL = ("completed", "no_contest", "cancelled")
_ATTRS = ("batting", "bowling", "fielding", "pace_handling", "spin_handling", "power", "accuracy",
          "composure", "form", "rating", "potential", "age", "growth", "retire_age")


def _team(conn: Connection, club: UUID, season_id: UUID | None = None) -> dict[str, Any] | None:
    """Engine team for a fixture. The XI is the league's saved line-up if it is still legal, else the main
    line-up; an unusable selection falls through to the engine's best legal XI (manager gets an inbox note)."""
    from app.domains.squad.presets import lineup_for_match

    name = conn.execute(text("select name from clubs where id=:c"), {"c": club}).scalar_one()
    rows = conn.execute(text("select * from players where club_id=:c and status='owned'"), {"c": club}).mappings().all()
    players = [{"id": str(r["id"]), "name": r["name"], "role": r["role"], "xp": {},
                **{k: r[k] for k in _ATTRS}} for r in rows]
    if len(players) < 11:
        return None
    xi, bench = lineup_for_match(conn, club, season_id, players)
    team: dict[str, Any] = {"id": str(club), "name": name, "players": players, "xi": xi, "bench": bench}
    lead = conn.execute(text("select captain_id, vice_id from club_tactics where club_id=:c"), {"c": club}).one_or_none()
    if lead is not None and (lead.captain_id or lead.vice_id):
        # only engine v8 reads these (captaincy); older engines ignore unknown team keys
        team["captain_id"] = str(lead.captain_id) if lead.captain_id else None
        team["vice_id"] = str(lead.vice_id) if lead.vice_id else None
    ov = overseas.origin_info(conn, club)
    if ov is not None:  # stored in the origin (live) so the Impact rule replays exactly; the engine ignores it
        team["overseas"] = ov
    if form.effects_enabled(conn):
        # Off by default (founder approval). Bounded nudge to batting/bowling, fixed here before kick-off,
        # so a live match stores these numbers in its origin and replays exactly. Flag off: no change at all.
        form.apply_effects(players, form.forms_for(conn, players))
        team["form_policy"] = form.FORM.version
    return team


def impact_off(conn: Connection, season_id: UUID, version: str) -> bool:
    """True when the league plays without the Impact Player and the match engine supports that (v8 and later)."""
    if version in ("v3", "v4", "v5", "v6", "v7"):
        return False
    return conn.execute(text("select not l.impact_player from seasons s join leagues l on l.id=s.league_id "
                             "where s.id=:s"), {"s": season_id}).scalar_one() is True


def _no_contest(conn: Connection, fid: UUID, why: str) -> str:
    conn.execute(text("insert into matches (fixture_id, engine_version, seed, mode, outcome, reason) "
                      "values (:f,:v,'none','auto','no_contest',:r)"), {"f": fid, "v": ENGINE_VERSION, "r": why})
    conn.execute(text("update fixtures set status='no_contest' where id=:f"), {"f": fid})
    f = conn.execute(text("select season_id, home_club_id, away_club_id from fixtures where id=:f"), {"f": fid}).one()
    _notify_result(conn, fid, f.season_id, (f.home_club_id, f.away_club_id), {})
    return "no_contest"


def _notify_result(conn: Connection, fid: UUID, season: UUID, clubs: tuple[UUID, UUID],
                   result: dict[UUID, str]) -> None:
    """One `match.result` per club. Only the outcome, never scores, seed or tactics, leaves the server."""
    for c in clubs:
        outbox_add(conn, topic=f"club:{c}", kind="match.result", resource_id=str(fid),
                   payload={"fixture_id": str(fid), "season_id": str(season), "result": result.get(c, "no_contest")})


def record_result(conn: Connection, f: Any, s: dict[str, Any], seed: str, mode: str, version: str = "v3",
                  origin: dict[str, Any] | None = None) -> None:
    """Write the immutable result of a completed engine state and close the fixture. `origin` (automatic matches)
    is what the match started from, kept privately so it can be replayed exactly; live matches keep theirs in
    match_attempts."""
    ih = next(i for i in s["innings"] if i["bat"] == 0)
    ia = next(i for i in s["innings"] if i["bat"] == 1)
    w = s["winner"]
    outcome = "tie" if w is None else ("home" if w == 0 else "away")
    winner = None if w is None else (f["home_club_id"] if w == 0 else f["away_club_id"])
    conn.execute(text(
        "insert into matches (fixture_id, engine_version, seed, mode, outcome, winner_club_id, reason, "
        "home_runs, home_wickets, home_balls, away_runs, away_wickets, away_balls, pitch, origin) "
        "values (:f,:v,:seed,:mode,:o,:w,:r,:hr,:hw,:hb,:ar,:aw,:ab,:pitch,cast(:origin as jsonb))"),
        {"f": f["id"], "v": version, "seed": seed, "mode": mode, "o": outcome, "w": winner, "pitch": s.get("pitch"),
         "origin": None if origin is None else json.dumps(origin),
         "r": s["reason"], "hr": ih["runs"], "hw": ih["wickets"],
         "hb": 120 if ih["wickets"] == 10 else ih["balls"], "ar": ia["runs"], "aw": ia["wickets"],
         "ab": 120 if ia["wickets"] == 10 else ia["balls"]})
    conn.execute(text("update fixtures set status='completed' where id=:f"), {"f": f["id"]})
    sides = (f["home_club_id"], f["away_club_id"])
    _notify_result(conn, f["id"], f["season_id"], sides,
                   {c: "tied" if winner is None else ("won" if c == winner else "lost") for c in sides})
    career.record_match(conn, f, s)  # per-player stats, careers, awards and milestones, same transaction
    splits.record(conn, f, s)  # team phase and pace/spin splits for opposition analysis, same transaction
    playbooks.record(conn, f, s)  # each club's own playbook actions (post-match history), same transaction


def play_fixture(conn: Connection, fixture_id: UUID) -> str:
    """Play one due fixture exactly once. Returns played/no_contest/skipped."""
    f = conn.execute(text("select * from fixtures where id=:f"), {"f": fixture_id}).mappings().one_or_none()
    if f is None:
        return "skipped"
    lock_resources(conn, [("season", str(f["season_id"]))])
    f = conn.execute(text("select * from fixtures where id=:f for update"), {"f": fixture_id}).mappings().one()
    if f["status"] != "scheduled" or conn.execute(
            text("select now() < :t"), {"t": f["scheduled_at"]}).scalar_one():
        return "skipped"
    if f["pitch"] is None:  # not published yet (e.g. scheduled moments before the flag): publish it at kick-off
        conditions.assign_pitch(conn, fixture_id, f["home_club_id"], f["away_club_id"])
        f = conn.execute(text("select * from fixtures where id=:f"), {"f": fixture_id}).mappings().one()
    from app.domains.match import live
    if live.enabled(conn):
        out = live.start_live(conn, f)
        if out == "no_contest":
            advance_season(conn, f["season_id"])
        return out
    home, away = _team(conn, f["home_club_id"], f["season_id"]), _team(conn, f["away_club_id"], f["season_id"])
    playoff = f["stage"] != "league"
    if home is None or away is None:
        out = _no_contest(conn, fixture_id, "squad_incomplete")
    else:
        seed = secrets.token_hex(16)
        version = new_match_version(conn)
        eng = engine_for(version)
        plans = [plan_for_engine(conn, f["home_club_id"], f["away_club_id"], f["season_id"]),
                 plan_for_engine(conn, f["away_club_id"], f["home_club_id"], f["season_id"])]
        # Same shape as a live match's origin (match_attempts.origin), taken before the engine touches the teams.
        origin: dict[str, Any] = {"home": copy.deepcopy(home), "away": copy.deepcopy(away), "plans": plans,
                                  "pitch": f["pitch"]}
        extra: dict[str, Any] = {}
        if impact_off(conn, f["season_id"], version):
            origin["impact"] = extra["impact"] = False
        try:
            s = eng.new_match(str(fixture_id), home, away, seed, playoff, **extra)
            overseas.attach(s, home, away)
            conditions.apply_pitch(eng, s, f["pitch"])  # the published pitch; None keeps the engine's own draw
            for side in (0, 1):  # saved bat/bowl plans, bowling plan and playbook (also stored in the origin)
                s["teams"][side]["plan"].update(plans[side])
            policy.play(eng, s)  # eng.play, plus each side's saved bowling plan if it has one
        except ValueError:
            return _no_contest(conn, fixture_id, "no_legal_xi")
        if s["phase"] != "complete":
            out = _no_contest(conn, fixture_id, "needs_replay")
        else:
            record_result(conn, f, s, seed, "auto", version, origin)
            out = "played"
    advance_season(conn, f["season_id"])
    return out


def standings(conn: Connection, season_id: UUID) -> list[dict[str, Any]]:
    clubs = conn.execute(text("select c.id, c.name from season_members m join clubs c on c.id=m.club_id "
                              "where m.season_id=:s"), {"s": season_id}).all()
    rows = {r.id: {"club_id": r.id, "name": r.name, "played": 0, "wins": 0, "losses": 0, "ties": 0,
                   "no_contests": 0, "points": 0, "rf": 0, "bf": 0, "ra": 0, "ba": 0} for r in clubs}
    for m in conn.execute(text(
            "select f.home_club_id h, f.away_club_id a, m.* from fixtures f join matches m on m.fixture_id=f.id "
            "where f.season_id=:s and f.stage='league'"), {"s": season_id}).mappings():
        for side, club in (("home", m["h"]), ("away", m["a"])):
            q = rows.get(club)
            if q is None:
                continue
            other = "away" if side == "home" else "home"
            q["played"] += 1
            if m["outcome"] == "no_contest":
                q["no_contests"] += 1
                q["points"] += 1
                continue
            q["rf"] += m[f"{side}_runs"]
            q["bf"] += m[f"{side}_balls"]
            q["ra"] += m[f"{other}_runs"]
            q["ba"] += m[f"{other}_balls"]
            if m["outcome"] == "tie":
                q["ties"] += 1
                q["points"] += 1
            elif m["winner_club_id"] == club:
                q["wins"] += 1
                q["points"] += 2
            else:
                q["losses"] += 1
    for q in rows.values():
        q["_nrr"] = (Fraction(6 * q["rf"], q["bf"]) - Fraction(6 * q["ra"], q["ba"])) if q["bf"] and q["ba"] else Fraction(0)
        q["nrr"] = round(float(q["_nrr"]), 3)
    ordered = sorted(rows.values(), key=lambda q: (-q["points"], -q["_nrr"], -q["wins"], str(q["club_id"])))
    for i, q in enumerate(ordered, start=1):
        q["rank"] = i
        del q["_nrr"]
    return ordered


def _schedule_playoff(conn: Connection, s: Any, stage: str, rnd: int, home: UUID, away: UUID) -> None:
    lock_resources(conn, [("club", str(c)) for c in (home, away)])
    last = conn.execute(text("select max(scheduled_at) from fixtures where season_id=:s"), {"s": s["id"]}).scalar_one()
    want = matchdays(last, s["timezone"], s["start_minute"], s["frequency"], 1)[0]
    taken = {(r.club_id, r.slot_start) for r in conn.execute(text(
        "select club_id, slot_start from fixture_clubs where club_id = any(:c) and slot_start >= now()"),
        {"c": [home, away]})}
    t = _place(taken, home, away, want)
    if t is None:
        raise ApiError(409, Reason.INVALID, "schedule_review")
    fid = conn.execute(text("insert into fixtures (season_id, stage, round, home_club_id, away_club_id, scheduled_at) "
                            "values (:s,:st,:r,:h,:a,:t) returning id"),
                       {"s": s["id"], "st": stage, "r": rnd, "h": home, "a": away, "t": t}).scalar_one()
    for c in (home, away):
        conn.execute(text("insert into fixture_clubs (fixture_id, club_id, slot_start) values (:f,:c,:t)"),
                     {"f": fid, "c": c, "t": t})
    conditions.assign_pitch(conn, fid, home, away)


def _winner(conn: Connection, fixture_id: UUID, home: UUID) -> tuple[UUID, UUID]:
    """(winner, loser) of a playoff fixture; no-contest/tie -> higher seed (home) advances."""
    r = conn.execute(text("select f.home_club_id h, f.away_club_id a, m.winner_club_id w from fixtures f "
                          "left join matches m on m.fixture_id=f.id where f.id=:f"), {"f": fixture_id}).one()
    w = r.w or r.h
    return (w, r.a if w == r.h else r.h)


def advance_season(conn: Connection, season_id: UUID) -> None:
    """Caller holds the season lock. Moves active -> playoffs -> completed as fixtures finish."""
    s = conn.execute(text("select * from seasons where id=:s"), {"s": season_id}).mappings().one()
    if s["status"] not in ("active", "playoffs"):
        return
    fx = conn.execute(text("select id, stage, round, status, home_club_id h, away_club_id a from fixtures "
                           "where season_id=:s"), {"s": season_id}).all()
    if any(f.status not in TERMINAL for f in fx):
        return
    stages = {f.stage for f in fx}
    if "final" in stages:
        final = next(f for f in fx if f.stage == "final")
        champ, runner = _winner(conn, final.id, final.h)
        conn.execute(text("update seasons set status='completed', champion_club_id=:c, updated_at=now() "
                          "where id=:s"), {"c": champ, "s": season_id})
        _reward(conn, season_id, s["capacity"], champ, runner)
        career.complete_season(conn, season_id, champ)
        return
    table = standings(conn, season_id)
    if "semi" in stages:
        semis = sorted((f for f in fx if f.stage == "semi"), key=lambda f: f.round)
        w1, _ = _winner(conn, semis[0].id, semis[0].h)
        w2, _ = _winner(conn, semis[1].id, semis[1].h)
        rank = {q["club_id"]: q["rank"] for q in table}
        hi, lo = (w1, w2) if rank[w1] < rank[w2] else (w2, w1)
        _schedule_playoff(conn, s, "final", 1, hi, lo)
    else:
        ids = [q["club_id"] for q in table]
        if s["capacity"] == 4:
            _schedule_playoff(conn, s, "final", 1, ids[0], ids[1])
        else:
            _schedule_playoff(conn, s, "semi", 1, ids[0], ids[3])
            _schedule_playoff(conn, s, "semi", 2, ids[1], ids[2])
    conn.execute(text("update seasons set status='playoffs', updated_at=now() where id=:s"), {"s": season_id})


def _reward(conn: Connection, season_id: UUID, size: int, champ: UUID, runner: UUID) -> None:
    c_amt, r_amt, p_amt = REWARDS[size]
    fixtures_played = {r.club_id: r.n for r in conn.execute(text(
        "select club_id, count(*) n from (select home_club_id club_id from fixtures f join matches m on m.fixture_id=f.id "
        "where f.season_id=:s and f.stage='league' and m.outcome<>'no_contest' union all "
        "select away_club_id from fixtures f join matches m on m.fixture_id=f.id where f.season_id=:s "
        "and f.stage='league' and m.outcome<>'no_contest') x group by club_id"), {"s": season_id})}
    members = [r.club_id for r in conn.execute(text(
        "select club_id from season_members where season_id=:s order by club_id"), {"s": season_id})]
    mint = system_account(conn, "mint", "purse", "mint")
    hosted = bool(conn.execute(text("select has_platform from seasons where id=:s"), {"s": season_id}).scalar_one())
    for club in members:
        kind, amt = ("champion", c_amt) if club == champ else ("runner_up", r_amt) if club == runner else ("participation", p_amt)
        paid, why = True, None
        if hosted:  # host clubs are computer-run: no money comes out of a league that has one
            paid, why = False, "hosted_league"
        elif fixtures_played.get(club, 0) < max(1, (size - 1) // 2):
            paid, why = False, "too_few_played"
        elif conn.execute(text("select count(*) from season_rewards where club_id=:c and paid and "
                               "created_at > now() - interval '30 days'"), {"c": club}).scalar_one() >= REWARD_CAP_30D:
            paid, why = False, "monthly_cap"
        conn.execute(text("insert into season_rewards (season_id, club_id, kind, amount_lakh, paid, reason) "
                          "values (:s,:c,:k,:a,:p,:w) on conflict do nothing"),
                     {"s": season_id, "c": club, "k": kind, "a": amt, "p": paid, "w": why})
        if paid:
            accts = ensure_club_accounts(conn, club)
            post(conn, business_key=f"season_reward:{season_id}:{club}", currency="purse", source="season_reward",
                 reason=kind, actor="system", ref=str(season_id),
                 entries=[Entry(mint, -amt), Entry(accts[("purse", "available")], amt)])
        outbox_add(conn, topic=f"club:{club}", kind="season.completed", resource_id=str(season_id),
                   payload={"season_id": str(season_id), "result": kind, "reward_lakh": amt if paid else 0})


def play_due(engine: Engine, limit: int = 40) -> int:
    ids = run_in_transaction(engine, lambda c: [r.id for r in c.execute(text(
        "select id from fixtures where status='scheduled' and scheduled_at <= now() order by scheduled_at, id "
        "limit :n"), {"n": limit})])
    n = 0
    for fid in ids:
        played = sweep.item("fixture.play", fid, lambda fid=fid: run_in_transaction(  # type: ignore[misc]
            engine, lambda c: play_fixture(c, fid)))
        if played is not None and played in ("played", "no_contest"):
            n += 1
    return n


def fast_forward(engine: Engine, season_id: UUID) -> int:
    """DEV/TEST ONLY: make every remaining fixture due now and play it (route is mounted only when the
    environment is local/test). Production schedules are never shifted."""
    from app.domains.leagues.schedule import start_season

    def due(c: Connection) -> None:
        c.execute(text("update seasons set starts_at = now() - interval '1 second' where id=:s and "
                       "status='recruiting' and starts_at is not null"), {"s": season_id})
    run_in_transaction(engine, due)
    run_in_transaction(engine, lambda c: start_season(c, season_id))
    n = 0
    for _ in range(80):
        ids = run_in_transaction(engine, lambda c: [r.id for r in c.execute(text(
            "update fixtures set scheduled_at = least(scheduled_at, now()) where season_id=:s and "
            "status='scheduled' returning id"), {"s": season_id})])
        if not ids:
            break
        for fid in ids:
            if run_in_transaction(engine, lambda c, fid=fid: play_fixture(c, fid)) in ("played", "no_contest"):  # type: ignore[misc]
                n += 1
    return n


def bracket(conn: Connection, season_id: UUID) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(text(
        "select f.id, f.stage, f.round, f.status, f.scheduled_at, f.home_club_id, f.away_club_id, "
        "h.name home_name, a.name away_name, m.winner_club_id, m.outcome from fixtures f "
        "join clubs h on h.id=f.home_club_id join clubs a on a.id=f.away_club_id "
        "left join matches m on m.fixture_id=f.id where f.season_id=:s and f.stage<>'league' "
        "order by case f.stage when 'semi' then 1 else 2 end, f.round"), {"s": season_id}).mappings()]

