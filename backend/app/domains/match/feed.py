"""Public match feed: what anyone allowed to see a live match may see, derived from the replayed state.

Everything here is a pure function of the state after the overs already played (live.replay stops at
overs_done), so it can never contain a future ball. It reads the engine's delivery events, which every
engine version v3 on records with the same keys, and it never outputs either side's approach (the events'
bat_intent and bowl_intent), a plan, a command, the seed or anything derived from the random stream.
Commentary wording varies by a hash of the public fixture id and ball number only.

Tactical alerts (alerts()) are for one participant: they read the public state plus that club's own
options, never the opponent's plan."""
import hashlib
from typing import Any

MAX_COMMENTARY = 400  # a whole match is about 260 deliveries plus Super Overs

_DISMISSAL = {"caught": "caught", "bowled": "bowled", "lbw": "LBW", "stumped": "stumped", "run out": "run out",
              "caught and bowled": "caught and bowled", "hit wicket": "hit wicket"}
_BOWLER_CREDIT = {"caught", "bowled", "lbw", "stumped", "caught and bowled", "hit wicket"}


def _pick(key: str, options: list[str]) -> str:
    return options[int(hashlib.sha256(key.encode()).hexdigest()[:8], 16) % len(options)]


def sym(o: Any) -> str:
    if o == "W":
        return "W"
    if o == "wide":
        return "Wd"
    if o == "no-ball":
        return "Nb"
    if o in ("B", "LB"):
        return str(o).lower()
    return str(o)


def overs(balls: int) -> str:
    return f"{balls // 6}.{balls % 6}"


def _rate(runs: int, balls: int) -> float | None:
    return round(runs * 6 / balls, 2) if balls > 0 else None


def _label(legal_after: int, legal: bool) -> str:
    """Over.ball as scorers show it: a legal ball is numbered by its own count, an extra by the next ball."""
    n = legal_after - 1 if legal else legal_after
    return f"{n // 6}.{n % 6 + 1}"


class _Tally:
    """Running figures per innings, rebuilt from the delivery events alone."""

    def __init__(self) -> None:
        self.bat: dict[str, dict[str, int]] = {}
        self.bowl: dict[str, dict[str, int]] = {}
        self.part_runs = 0
        self.part_balls = 0
        self.runs = 0

    def batter(self, p: str) -> dict[str, int]:
        return self.bat.setdefault(p, {"runs": 0, "balls": 0, "fours": 0, "sixes": 0})

    def bowler(self, p: str) -> dict[str, int]:
        return self.bowl.setdefault(p, {"balls": 0, "runs": 0, "wickets": 0})


def _name(s: dict[str, Any], pid: str | None) -> str:
    if pid is None:
        return ""
    for t in s["teams"]:
        p = t["players"].get(pid)
        if p is not None:
            return str(p["name"])
    return "Unknown"


def _walk(s: dict[str, Any], mid: str, clubs: tuple[Any, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]],
                                                                       list[_Tally]]:
    """One pass over the events: commentary for every delivery and the public timeline."""
    comm: list[dict[str, Any]] = []
    line: list[dict[str, Any]] = []
    tallies: list[_Tally] = []
    last_label = "0.0"
    cur_inn = 0
    for e in s.get("events") or []:
        if e["type"] == "impact":
            who = clubs[e["side"]]
            line.append({"seq": e["seq"], "innings": max(cur_inn, 1), "over": last_label, "kind": "impact",
                         "club_id": who, "text": f"Impact substitution: {_name(s, e['incoming'])} comes in for "
                                                 f"{_name(s, e['outgoing'])}."})
            continue
        if e["type"] == "super_over":
            lab = f"Super Over {e['round']}"
            text = f"{_name(s, e.get('bowler'))} to {_name(s, e.get('batter'))}, {_so_text(e['outcome'])}"
            comm.append({"seq": e["seq"], "innings": len(s["innings"]), "over": lab, "kind": _kind(e["outcome"]),
                         "outcome": sym(e["outcome"]), "text": text, "score": f"{e['runs']}/{e['wickets']}"})
            if e["outcome"] == "W" or e["outcome"] in (4, 6):
                line.append({"seq": e["seq"], "innings": len(s["innings"]), "over": lab,
                             "kind": "wicket" if e["outcome"] == "W" else ("six" if e["outcome"] == 6 else "four"),
                             "club_id": clubs[e["side"]], "text": text})
            continue
        if e["type"] != "delivery":
            continue
        inn = e["innings"]
        while len(tallies) < inn:
            tallies.append(_Tally())
            if len(tallies) == 2:
                first = s["innings"][0]
                line.append({"seq": e["seq"] - 0.5, "innings": 2, "over": "0.0", "kind": "innings_break",
                             "club_id": clubs[first["bat"]],
                             "text": f"Innings break. Target {first['runs'] + 1} from 20 overs."})
        cur_inn = inn
        t = tallies[inn - 1]
        o = e["outcome"]
        delta = e["runs"] - t.runs
        t.runs = e["runs"]
        legal = o not in ("wide", "no-ball")
        lab = _label(e["ball"], legal)
        last_label = lab if legal else last_label
        b, bw = t.batter(e["batter"]), t.bowler(e["bowler"])
        before_bat, before_wk = b["runs"], bw["wickets"]
        bat_runs = o if isinstance(o, int) else (delta - 1 if o == "no-ball" else 0)
        b["runs"] += bat_runs
        b["fours"] += bat_runs == 4
        b["sixes"] += bat_runs == 6
        if legal:
            b["balls"] += 1
            bw["balls"] += 1
        if o not in ("B", "LB"):
            bw["runs"] += delta
        part_before = t.part_runs
        t.part_runs += delta
        t.part_balls += legal
        if o == "W" and e.get("dismissal") in _BOWLER_CREDIT:
            bw["wickets"] += 1
        text, kind = _describe(s, mid, e, b, bat_runs, delta)
        inns = s["innings"][inn - 1]
        chasing = inn == 2
        notes: list[str] = []
        milestone: list[str] = []
        for m in (50, 100):
            if before_bat < m <= b["runs"]:
                milestone.append(f"{'Fifty' if m == 50 else 'Hundred'} for {_name(s, e['batter'])}, "
                                 f"off {b['balls']} balls.")
        for m in (3, 5):
            if before_wk < m <= bw["wickets"]:
                milestone.append(f"{m} wickets for {_name(s, e['bowler'])}.")
        for m in (50, 100, 150, 200, 250):
            if e["runs"] - delta < m <= e["runs"]:
                milestone.append(f"{m} up in {overs(e['ball'])} overs.")
        for m in (50, 100):
            if part_before < m <= t.part_runs and o != "W":
                milestone.append(f"{m} partnership.")
        if o == "W":
            if part_before >= 20:
                notes.append(f"That ends a partnership of {part_before}.")
            t.part_runs, t.part_balls = 0, 0
        if chasing and s["innings"][0] and e["runs"] <= s["innings"][0]["runs"]:
            need = s["innings"][0]["runs"] + 1 - e["runs"]
            left = 120 - e["ball"]
            if left > 0 and (need <= 30 or e["ball"] % 6 == 0 and legal):
                notes.append(f"{need} needed from {left} ball{'s' if left != 1 else ''}.")
        if legal and e["ball"] % 6 == 0 and not (chasing and notes):
            notes.append(f"End of over {e['ball'] // 6}: {e['runs']}/{e['wickets']}.")
        if o == "no-ball":
            notes.append("Free hit next ball.")
        full = " ".join([text, *milestone, *notes])
        comm.append({"seq": e["seq"], "innings": inn, "over": lab, "kind": kind, "outcome": sym(o),
                     "text": full, "score": f"{e['runs']}/{e['wickets']}"})
        bat_club = clubs[inns["bat"]]
        if kind in ("wicket", "four", "six"):
            line.append({"seq": e["seq"], "innings": inn, "over": lab, "kind": kind, "club_id": bat_club,
                         "text": text})
        for ms in milestone:
            line.append({"seq": e["seq"] + 0.1, "innings": inn, "over": lab, "kind": "milestone",
                         "club_id": bat_club, "text": ms})
    return comm, line, tallies


def _kind(o: Any) -> str:
    if o == "W":
        return "wicket"
    if o == 6:
        return "six"
    if o == 4:
        return "four"
    if o in ("wide", "no-ball", "B", "LB"):
        return "extra"
    return "dot" if o == 0 else "run"


def _so_text(o: Any) -> str:
    return {"W": "OUT!", 6: "SIX!", 4: "FOUR!", 0: "no run.", "wide": "wide.", "no-ball": "no ball."}.get(
        o, f"{o} run{'s' if o != 1 else ''}." if isinstance(o, int) else f"{o}.")


def _describe(s: dict[str, Any], mid: str, e: dict[str, Any], b: dict[str, int], bat_runs: int,
              delta: int) -> tuple[str, str]:
    bowler, batter = _name(s, e["bowler"]), _name(s, e["batter"])
    o = e["outcome"]
    key = f"{mid}:{e['seq']}"
    head = f"{bowler} to {batter}, "
    if o == "W":
        how = _DISMISSAL.get(e.get("dismissal") or "", "out")
        tail = _pick(key, [f"OUT, {how}!", f"OUT! {how.capitalize()}.", f"gone, {how}!"])
        return head + f"{tail} {batter} {b['runs']} ({b['balls']}).", "wicket"
    if o == 6:
        return head + _pick(key, ["SIX! Clean over the rope.", "SIX! That one went a long way.",
                                  "SIX! Right out of the middle."]), "six"
    if o == 4:
        return head + _pick(key, ["FOUR! Finds the gap.", "FOUR! Races to the boundary.",
                                  "FOUR! Beats the fielder."]), "four"
    if o == 0:
        return head + _pick(key, ["no run.", "dot ball, well bowled.", "blocked, no run."]), "dot"
    if o == "wide":
        return head + ("wide." if delta == 1 else f"wide, {delta} runs."), "extra"
    if o == "no-ball":
        return head + ("no ball." if bat_runs == 0 else f"no ball, and {bat_runs} off the bat."), "extra"
    if o in ("B", "LB"):
        word = "byes" if o == "B" else "leg byes"
        return head + (f"{delta} {word[:-1] if delta == 1 else word}."), "extra"
    if o == 1:
        return head + _pick(key, ["one run.", "pushed away for a single.", "a quick single."]), "run"
    return head + f"{o} runs.", "run"


def public(s: dict[str, Any], mid: str, clubs: tuple[Any, Any], live: bool, since: float = 0) -> dict[str, Any]:
    """Scoreboard, the batters at the crease, the bowler, recent overs, commentary after `since` and the
    public timeline."""
    comm, line, tallies = _walk(s, mid, clubs)
    inns = s["innings"]
    board = [{"batting_club_id": clubs[i["bat"]], "runs": i["runs"], "wickets": i["wickets"], "balls": i["balls"]}
             for i in inns]
    cur = inns[-1]
    target = inns[0]["runs"] + 1 if len(inns) == 2 else None
    need = max(0, target - cur["runs"]) if target is not None else None
    left = 120 - cur["balls"]
    out: dict[str, Any] = {
        "scoreboard": {
            "innings": board, "target": target, "run_rate": _rate(cur["runs"], cur["balls"]),
            "runs_needed": need, "balls_left": left if target is not None else None,
            "required_rate": round(need * 6 / left, 2) if need is not None and left > 0 else None,
        },
        "crease": [], "partnership": None, "bowler": None, "recent_overs": [],
        "commentary": [c for c in comm if c["seq"] > since][-MAX_COMMENTARY:],
        "timeline": sorted(line, key=lambda x: x["seq"]),
        "last_seq": comm[-1]["seq"] if comm else 0,
    }
    for x in out["timeline"]:
        x["seq"] = int(x["seq"])
    t = tallies[len(inns) - 1] if len(tallies) >= len(inns) else _Tally()
    if live and not cur.get("complete"):
        for pid, strike in ((cur["striker"], True), (cur["non_striker"], False)):
            if pid is None:
                continue
            f = t.bat.get(pid, {"runs": 0, "balls": 0, "fours": 0, "sixes": 0})
            out["crease"].append({"id": pid, "name": _name(s, pid), "on_strike": strike, **f})
        out["partnership"] = {"runs": t.part_runs, "balls": t.part_balls}
    if cur["overs"]:
        pid = cur["overs"][-1]["bowler"]
        f = t.bowl.get(pid, {"balls": 0, "runs": 0, "wickets": 0})
        out["bowler"] = {"id": pid, "name": _name(s, pid), "overs": overs(f["balls"]), "runs": f["runs"],
                         "wickets": f["wickets"], "economy": _rate(f["runs"], f["balls"])}
    recent: list[dict[str, Any]] = []
    for k, i in enumerate(inns):
        for n, ov in enumerate(i["overs"]):
            recent.append({"innings": k + 1, "over": n + 1, "bowler": _name(s, ov["bowler"]),
                           "outcomes": [sym(v) for v in ov["outcomes"]], "score": ov["score"]})
    out["recent_overs"] = recent[-4:]
    return out


def alerts(s: dict[str, Any], side: int, over_no: int, impact_open: bool, bowlers_left: dict[str, int]) -> list[
        dict[str, str]]:
    """At most three decision prompts for one participant, most important first. Reads only what has happened
    and the viewer's own options."""
    inns = s["innings"]
    cur = inns[-1]
    batting = cur["bat"] == side
    nxt = cur["balls"] // 6 + 1  # the over about to be played
    out: list[tuple[int, dict[str, str]]] = []
    last = cur["overs"][-1]["outcomes"] if cur["overs"] else []
    lost = sum(1 for v in last if v == "W")
    recent_w = sum(1 for ov in cur["overs"][-3:] for v in ov["outcomes"] if v == "W")
    if batting and lost and cur["remaining"]:
        out.append((0, {"kind": "wicket", "level": "high",
                        "text": f"{'A wicket' if lost == 1 else f'{lost} wickets'} fell last over. "
                                "Check who bats next."}))
    if batting and recent_w >= 3:
        out.append((1, {"kind": "collapse", "level": "high",
                        "text": f"{recent_w} wickets in the last {min(3, len(cur['overs']))} overs. "
                                "A safer approach protects the tail."}))
    if len(inns) == 2:
        target = inns[0]["runs"] + 1
        left = 120 - cur["balls"]
        need = target - cur["runs"]
        if left > 0 and need > 0:
            rr = need * 6 / left
            if batting and rr >= 11:
                out.append((2, {"kind": "chase", "level": "high",
                                "text": f"You need {rr:.1f} an over. Time to attack?"}))
            if not batting and rr >= 11:
                out.append((3, {"kind": "defend", "level": "info",
                                "text": f"They need {rr:.1f} an over. Keeping it tight wins this."}))
            if not batting and rr < 6 and cur["wickets"] < 7:
                out.append((3, {"kind": "defend", "level": "info",
                                "text": f"They need only {rr:.1f} an over. You need wickets."}))
    if not batting and 16 <= nxt <= 20 and bowlers_left:
        best = sorted(bowlers_left.items(), key=lambda kv: -kv[1])[:3]
        names = ", ".join(f"{_name(s, p)} {n}" for p, n in best)
        out.append((4, {"kind": "death", "level": "info", "text": f"Death overs. Overs left: {names}."}))
    if impact_open and over_no >= 10:
        out.append((5, {"kind": "impact", "level": "info",
                        "text": "Your Impact substitution is still unused."}))
    if nxt == 20:
        out.append((6, {"kind": "last_over", "level": "high", "text": "Final over of the innings."}))
    return [a for _, a in sorted(out, key=lambda x: x[0])][:3]
