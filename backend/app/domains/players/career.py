"""Player careers: what each player did in each match, and everything derived from it.

Writes happen only inside the transaction that records a result (`record_match`) or completes a season
(`complete_season`). Both are exactly-once: stats rows are keyed by (fixture, player) and inserted with
`on conflict do nothing`, and only rows that were actually inserted feed the career totals, so a replay
can never count a match twice.

Nothing here changes how a match is played. Awards use a deterministic integer score (policy
`awards-v1`) with fixed tiebreaks, so the same result always gives the same award.

Reads expose public cricket facts only: names, clubs, scores, awards, transfer prices (auction prices
are already public on the market). Never potential, retire age, growth, emails or balances."""
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.core.errors import ApiError, Reason
from app.domains.players.calendar import PHASES, next_ageing_at, phase


@dataclass(frozen=True)
class AwardsPolicy:
    version: str = "awards-v1"
    wicket: int = 25          # one wicket is worth 25 runs
    fifty_bonus: int = 10
    hundred_bonus: int = 20
    haul_bonus: int = 10      # three or more wickets
    win_bonus: int = 15       # player of the match leans to the winning side, as in real cricket


AWARDS = AwardsPolicy()
HONOURS_RULE = "honours-v1"   # a title counts for every player who appeared for the champion that season

RUNS_MARKS = (250, 500, 1000, 2000, 5000)
WICKET_MARKS = (25, 50, 100, 200)
MATCH_MARKS = (10, 25, 50, 100, 200)


def match_score(runs: int, bowl_balls: int, bowl_runs: int, wickets: int, won: bool, p: AwardsPolicy = AWARDS) -> int:
    """Integer impact score. Economy counts only when the bowler went for fewer than a run a ball."""
    s = runs + p.wicket * wickets + max(0, bowl_balls - bowl_runs)
    s += p.hundred_bonus if runs >= 100 else p.fifty_bonus if runs >= 50 else 0
    s += p.haul_bonus if wickets >= 3 else 0
    return s + (p.win_bonus if won else 0)


def crossed(before: dict[str, int], after: dict[str, int], match: dict[str, int]) -> list[str]:
    """Milestone kinds reached by this match. `match` holds this match's own figures (for hauls)."""
    out = [f"runs_{m}" for m in RUNS_MARKS if before["runs"] < m <= after["runs"]]
    out += [f"wickets_{m}" for m in WICKET_MARKS if before["wickets"] < m <= after["wickets"]]
    out += [f"matches_{m}" for m in MATCH_MARKS if before["matches"] < m <= after["matches"]]
    for key, kind in (("fifties", "first_fifty"), ("hundreds", "first_hundred"), ("potm", "first_potm")):
        if before[key] == 0 and after[key] > 0:
            out.append(kind)
    w = match.get("wickets", 0)
    if w >= 5:
        out.append("haul_5w")
    elif w >= 4:
        out.append("haul_4w")
    return out


def _lines(s: dict[str, Any]) -> list[dict[str, Any]]:
    """One line per player who appeared: the XI at the end plus anyone who batted or bowled."""
    main: dict[int, dict[str, Any]] = {}
    for inn in s["innings"]:  # the first innings for each side; a super over is not a career innings
        main.setdefault(inn["bat"], inn)
    rows: dict[str, dict[str, Any]] = {}
    strength = [_xi_rating(s["teams"][side]) for side in (0, 1)]
    for side in (0, 1):
        ids = list(s["teams"][side].get("xi") or [])
        bat, bowl = main.get(side), main.get(1 - side)
        order = list((bat or {}).get("batters", {}))  # batters are added as they come in
        ids += [p for p in (bat or {}).get("batters", {}) if p not in ids]
        ids += [p for p in (bowl or {}).get("bowlers", {}) if p not in ids]
        for pid in ids:
            b = (bat or {}).get("batters", {}).get(pid)
            w = (bowl or {}).get("bowlers", {}).get(pid, {})
            rows[pid] = {"pid": pid, "side": side, "batted": b is not None,
                         "runs": (b or {}).get("runs", 0), "balls": (b or {}).get("balls", 0),
                         "fours": (b or {}).get("fours", 0), "sixes": (b or {}).get("sixes", 0),
                         "out": bool((b or {}).get("out")), "dismissal": (b or {}).get("dismissal"),
                         "bowl_balls": w.get("balls", 0), "bowl_runs": w.get("runs", 0),
                         "wickets": w.get("wickets", 0), "won": s.get("winner") == side,
                         "bat_pos": order.index(pid) + 1 if pid in order and order.index(pid) < 11 else None,
                         "team_rating": strength[side], "opp_rating": strength[1 - side]}
    return list(rows.values())


def _xi_rating(team: dict[str, Any]) -> int | None:
    """Average rating of a side's XI as it was at kick-off (form context, policy form-v1)."""
    ps = team.get("players") or {}
    vals = [int(ps[p]["rating"]) for p in team.get("xi") or [] if p in ps and ps[p].get("rating") is not None]
    return max(0, min(99, round(sum(vals) / len(vals)))) if vals else None


def _potm(lines: list[dict[str, Any]]) -> str | None:
    if not lines:
        return None
    best = min(lines, key=lambda r: (-match_score(r["runs"], r["bowl_balls"], r["bowl_runs"], r["wickets"], r["won"]),
                                     -r["wickets"], -r["runs"], r["pid"]))
    return str(best["pid"])


def record_match(conn: Connection, f: Any, s: dict[str, Any]) -> None:
    """Called inside record_result's transaction. Idempotent per (fixture, player)."""
    lines = _lines(s)
    potm = _potm(lines)
    clubs = (f["home_club_id"], f["away_club_id"])
    for r in lines:
        club = clubs[r["side"]]
        got = conn.execute(text(
            "insert into player_match_stats (fixture_id, player_id, club_id, season_id, stage, batted, runs, balls, "
            "fours, sixes, out, dismissal, bowl_balls, bowl_runs, wickets, won, potm, bat_pos, team_rating, opp_rating) "
            "values (:f,:p,:c,:s,:st,:bt,:r,:b,:f4,:s6,:o,:d,:bb,:br,:w,:won,:pm,:bp,:tr,:orr) "
            "on conflict do nothing returning player_id"),
            {"f": f["id"], "p": r["pid"], "c": club, "s": f["season_id"], "st": f["stage"], "bt": r["batted"],
             "r": r["runs"], "b": r["balls"], "f4": r["fours"], "s6": r["sixes"], "o": r["out"], "d": r["dismissal"],
             "bb": r["bowl_balls"], "br": r["bowl_runs"], "w": r["wickets"], "won": r["won"],
             "pm": r["pid"] == potm, "bp": r["bat_pos"], "tr": r["team_rating"], "orr": r["opp_rating"]}).first()
        if got is None:
            continue  # already recorded: never count twice
        _add_to_career(conn, f, club, r, r["pid"] == potm)
    if potm is not None:
        w = next(r for r in lines if r["pid"] == potm)
        conn.execute(text(
            "insert into player_awards (player_id, club_id, kind, fixture_id, season_id, value, policy_version) "
            "values (:p,:c,'potm',:f,:s,:v,:pv) on conflict do nothing"),
            {"p": potm, "c": clubs[w["side"]], "f": f["id"], "s": f["season_id"], "pv": AWARDS.version,
             "v": match_score(w["runs"], w["bowl_balls"], w["bowl_runs"], w["wickets"], w["won"])})


_KEYS = ("runs", "wickets", "matches", "fifties", "hundreds", "potm")


def _add_to_career(conn: Connection, f: Any, club: Any, r: dict[str, Any], potm: bool) -> None:
    conn.execute(text("insert into player_careers (player_id) values (:p) on conflict do nothing"), {"p": r["pid"]})
    before = conn.execute(text("select * from player_careers where player_id=:p for update"),
                          {"p": r["pid"]}).mappings().one()
    fifty = 1 if 50 <= r["runs"] < 100 else 0
    hundred = 1 if r["runs"] >= 100 else 0
    hs, hs_no = before["high_score"], before["high_score_not_out"]
    new_hs = r["batted"] and (hs is None or r["runs"] > hs or (r["runs"] == hs and not r["out"] and not hs_no))
    bw, br = before["best_wickets"], before["best_runs"]
    bowled = r["bowl_balls"] > 0
    new_best = bowled and (bw is None or r["wickets"] > bw or (r["wickets"] == bw and r["bowl_runs"] < br))
    after = conn.execute(text(
        "update player_careers set matches=matches+1, innings=innings+:inn, not_outs=not_outs+:no, runs=runs+:r, "
        "balls=balls+:b, fours=fours+:f4, sixes=sixes+:s6, fifties=fifties+:fi, hundreds=hundreds+:hu, "
        "bowl_balls=bowl_balls+:bb, bowl_runs=bowl_runs+:br, wickets=wickets+:w, potm=potm+:pm, "
        "high_score=case when :nhs then :r else high_score end, "
        "high_score_not_out=case when :nhs then :hno else high_score_not_out end, "
        "high_score_fixture_id=case when :nhs then :fx else high_score_fixture_id end, "
        "best_wickets=case when :nb then :w else best_wickets end, "
        "best_runs=case when :nb then :br else best_runs end, "
        "best_fixture_id=case when :nb then :fx else best_fixture_id end, updated_at=now() "
        "where player_id=:p returning *"),
        {"p": r["pid"], "inn": int(r["batted"]), "no": int(r["batted"] and not r["out"]), "r": r["runs"],
         "b": r["balls"], "f4": r["fours"], "s6": r["sixes"], "fi": fifty, "hu": hundred, "bb": r["bowl_balls"],
         "br": r["bowl_runs"], "w": r["wickets"], "pm": int(potm), "nhs": bool(new_hs), "hno": not r["out"],
         "nb": bool(new_best), "fx": f["id"]}).mappings().one()
    for kind in crossed({k: before[k] for k in _KEYS}, {k: after[k] for k in _KEYS}, {"wickets": r["wickets"]}):
        conn.execute(text("insert into player_milestones (player_id, kind, fixture_id, club_id) "
                          "values (:p,:k,:f,:c) on conflict do nothing"),
                     {"p": r["pid"], "k": kind, "f": f["id"], "c": club})


def complete_season(conn: Connection, season_id: UUID, champion: UUID | None) -> None:
    """Called in the transaction that completes the season. Season awards and titles, exactly once."""
    per = conn.execute(text(
        "select player_id, sum(runs) runs, sum(balls) balls, sum(wickets) wickets, sum(bowl_runs) bowl_runs, "
        "(array_agg(club_id order by played_at desc))[1] club_id from player_match_stats where season_id=:s "
        "group by player_id"), {"s": season_id}).mappings().all()
    scores = {r.player_id: 0 for r in conn.execute(text(
        "select player_id from player_match_stats where season_id=:s"), {"s": season_id})}
    for m in conn.execute(text("select * from player_match_stats where season_id=:s"), {"s": season_id}).mappings():
        scores[m["player_id"]] += match_score(m["runs"], m["bowl_balls"], m["bowl_runs"], m["wickets"], m["won"])
    picks = []
    if per:
        runs = min(per, key=lambda r: (-r["runs"], r["balls"], str(r["player_id"])))
        picks.append(("season_most_runs", runs, runs["runs"]))
        wk = min(per, key=lambda r: (-r["wickets"], r["bowl_runs"], str(r["player_id"])))
        if wk["wickets"] > 0:
            picks.append(("season_most_wickets", wk, wk["wickets"]))
        top = min(per, key=lambda r: (-scores[r["player_id"]], str(r["player_id"])))
        picks.append(("season_player", top, scores[top["player_id"]]))
    for kind, r, value in picks:
        conn.execute(text(
            "insert into player_awards (player_id, club_id, kind, season_id, value, policy_version) "
            "values (:p,:c,:k,:s,:v,:pv) on conflict do nothing"),
            {"p": r["player_id"], "c": r["club_id"], "k": kind, "s": season_id, "v": int(value),
             "pv": AWARDS.version})
    if champion is None:
        return
    won = conn.execute(text(
        "insert into player_titles (player_id, season_id, club_id, rule_version) "
        "select distinct player_id, :s, :c, :rv from player_match_stats where season_id=:s and club_id=:c "
        "on conflict do nothing returning player_id"), {"s": season_id, "c": champion, "rv": HONOURS_RULE}).all()
    for (pid,) in won:
        conn.execute(text("insert into player_careers (player_id) values (:p) on conflict do nothing"), {"p": pid})
        conn.execute(text("update player_careers set titles=titles+1, updated_at=now() where player_id=:p"),
                     {"p": pid})


# ---------------------------------------------------------------------------------------------- reads

_TOTALS = ("matches", "innings", "not_outs", "runs", "balls", "fours", "sixes", "fifties", "hundreds", "high_score",
           "high_score_not_out", "bowl_balls", "bowl_runs", "wickets", "best_wickets", "best_runs", "potm", "titles")
_MOVE = {"starter": "joined", "academy_cover": "joined", "auction": "auction", "trade": "trade",
         "release": "release", "age_retirement": "retirement"}


def _totals(row: Any) -> dict[str, Any]:
    t = {k: (row[k] if row is not None else None) for k in _TOTALS}
    for k in _TOTALS:
        if t[k] is None and k not in ("high_score", "best_wickets", "best_runs"):
            t[k] = False if k == "high_score_not_out" else 0
    return t


def player_career(conn: Connection, player_id: UUID) -> dict[str, Any]:
    p = conn.execute(text("select id, name, role, age, status, club_id, retired_at, now() at_now from players "
                          "where id=:p"),
                     {"p": player_id}).mappings().one_or_none()
    if p is None:
        raise ApiError(404, Reason.NOT_FOUND, "Player not found.")
    tot = conn.execute(text("select * from player_careers where player_id=:p"), {"p": player_id}).mappings().first()
    hist = conn.execute(text(
        "select h.reason, h.effective_at, h.from_club_id, h.to_club_id, h.price_lakh, fc.name from_name, "
        "tc.name to_name from player_history h left join clubs fc on fc.id=h.from_club_id "
        "left join clubs tc on tc.id=h.to_club_id where h.player_id=:p and h.reason = any(:r) "
        "order by h.effective_at, h.id"), {"p": player_id, "r": list(_MOVE)}).mappings().all()
    transfers = [{"kind": _MOVE[h["reason"]], "at": h["effective_at"], "from_club_id": h["from_club_id"],
                  "from_club": h["from_name"], "to_club_id": h["to_club_id"], "to_club": h["to_name"],
                  "price_lakh": h["price_lakh"]} for h in hist]
    franchises: list[dict[str, Any]] = []
    for t in transfers:
        if franchises and franchises[-1]["until"] is None and t["kind"] in ("auction", "trade", "release", "retirement"):
            franchises[-1]["until"] = t["at"]
        if t["to_club_id"] is not None:
            franchises.append({"club_id": t["to_club_id"], "club": t["to_club"], "since": t["at"], "until": None})
    spell = conn.execute(text(
        "select club_id, count(*) matches, sum(runs) runs, sum(wickets) wickets from player_match_stats "
        "where player_id=:p group by club_id"), {"p": player_id}).mappings().all()
    by_club = {r["club_id"]: r for r in spell}
    for fr in franchises:
        r = by_club.get(fr["club_id"])
        fr.update(matches=int(r["matches"]) if r else 0, runs=int(r["runs"] or 0) if r else 0,
                  wickets=int(r["wickets"] or 0) if r else 0)
    awards = [dict(r) for r in conn.execute(text(
        "select a.kind, a.season_id, a.fixture_id, a.value, a.created_at at, c.name club from player_awards a "
        "left join clubs c on c.id=a.club_id where a.player_id=:p order by a.created_at desc, a.id desc limit 50"),
        {"p": player_id}).mappings()]
    milestones = [dict(r) for r in conn.execute(text(
        "select kind, fixture_id, reached_at from player_milestones where player_id=:p order by reached_at, kind"),
        {"p": player_id}).mappings()]
    titles = [dict(r) for r in conn.execute(text(
        "select t.season_id, t.club_id, c.name club, l.name league, s.number season_number, t.created_at at "
        "from player_titles t join clubs c on c.id=t.club_id join seasons s on s.id=t.season_id "
        "join leagues l on l.id=s.league_id where t.player_id=:p order by t.created_at desc"),
        {"p": player_id}).mappings()]
    recent = [dict(r) for r in conn.execute(text(
        "select m.fixture_id, m.played_at, m.club_id, c.name club, m.batted, m.runs, m.balls, m.out, m.bowl_balls, "
        "m.bowl_runs, m.wickets, m.potm, m.won from player_match_stats m join clubs c on c.id=m.club_id "
        "where m.player_id=:p order by m.played_at desc limit 10"), {"p": player_id}).mappings()]
    return {"id": p["id"], "name": p["name"], "role": p["role"], "age": p["age"], "status": p["status"],
            "club_id": p["club_id"], "retired_at": p["retired_at"],
            "phase": phase(p["age"], p["status"] == "retired"), "phase_policy": PHASES.version,
            "next_ageing_at": next_ageing_at(p["at_now"]) if p["status"] in ("owned", "system_pool") else None,
            "totals": _totals(tot),
            "franchises": franchises, "transfers": transfers, "awards": awards, "milestones": milestones,
            "titles": titles, "recent": recent}


def retired(conn: Connection, q: str | None, limit: int, before: datetime | None) -> dict[str, Any]:
    """Retired players, newest first. Keyset on retired_at so pages stay stable as more players retire."""
    rows = conn.execute(text(
        "select p.id, p.name, p.role, p.age, p.retired_at, "
        "(select h.from_club_id from player_history h where h.player_id=p.id and h.to_status='retired' "
        " order by h.id desc limit 1) last_club_id, "
        "coalesce(k.matches,0) matches, coalesce(k.runs,0) runs, coalesce(k.wickets,0) wickets, "
        "coalesce(k.titles,0) titles, k.high_score from players p left join player_careers k on k.player_id=p.id "
        "where p.status='retired' and p.retired_at is not null "
        "and (cast(:q as text) is null or p.name ilike '%' || cast(:q as text) || '%') "
        "and (cast(:b as timestamptz) is null or p.retired_at < cast(:b as timestamptz)) "
        "order by p.retired_at desc, p.id limit :n"),
        {"q": q, "b": before, "n": limit + 1}).mappings().all()
    items = [dict(r) for r in rows[:limit]]
    clubs = {r.id: r.name for r in conn.execute(text("select id, name from clubs where id = any(:i)"),
                                                 {"i": [i["last_club_id"] for i in items if i["last_club_id"]]})}
    for i in items:
        i["last_club"] = clubs.get(i["last_club_id"])
    nxt = items[-1]["retired_at"] if len(rows) > limit else None
    return {"items": items, "next_before": nxt}


def season_awards(conn: Connection, season_id: UUID) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(text(
        "select a.kind, a.player_id, p.name player, a.club_id, c.name club, a.fixture_id, a.value "
        "from player_awards a join players p on p.id=a.player_id left join clubs c on c.id=a.club_id "
        "where a.season_id=:s order by case a.kind when 'season_player' then 1 when 'season_most_runs' then 2 "
        "when 'season_most_wickets' then 3 else 4 end, a.created_at, a.id"), {"s": season_id}).mappings()]
