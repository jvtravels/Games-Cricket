"""Squad analysis: capacity, role balance, strength, meaningful weaknesses, bench cover for each starter and
a recommended XI. Read-only. Every claim is about something the match engine actually reads:

- the XI needs a wicketkeeper and 5 bowling options (fast bowler, spinner or all-rounder);
- spinners are more dangerous on spin pitches and fast bowlers on pace pitches, and batters face them with
  spin or pace handling;
- with pitch reports on, each fixture's pitch is published before kick-off to both managers (see
  app.domains.match.conditions) and the fixture lobby links here with that pitch's variant; otherwise the engine
  draws the pitch at kick-off and the variant is the manager's own guess. The surface's small day-to-day batting
  variation stays hidden from everyone until play starts.
- other clubs' skill sheets are private, so the recommendation does not read the opposition's skills.
"""
from typing import Any, Literal
from uuid import UUID

from sqlalchemy import Connection, text

from app.domains.players import form as fm
from app.domains.players.starter import ATTRS, MAX_ROSTER, MIN_ROSTER
from app.domains.squad import rules
from app.engine.v3 import engine as v3

Variant = Literal["balanced", "spin", "pace"]
TEMPLATE = {"Opener": 2, "Anchor": 1, "Middle order": 1, "Finisher": 0, "Wicketkeeper": 1, "All-rounder": 2,
            "Fast bowler": 2, "Spinner": 2}  # the engine's default_lineup shape
_ORDER = {"Opener": 0, "Anchor": 1, "Middle order": 2, "Wicketkeeper": 3, "Finisher": 4, "All-rounder": 5,
          "Fast bowler": 6, "Spinner": 6}
NOTE = ("Based on your players' ratings and roles. Other clubs' skills are private, so they are not used. Pick the "
        "variant that matches your next pitch (shown in the fixture lobby once it is published).")


def squad(conn: Connection, club: UUID) -> list[dict[str, Any]]:
    rows = conn.execute(text(
        "select p.id, p.name, p.role, p.age, p.rating, p.potential, " + ", ".join(f"p.{a}" for a in ATTRS) +
        ", (not p.nontradable and (p.starter_lock_until is null or p.starter_lock_until <= now())) tradable, "
        "l.kind slot, l.ordinal from players p left join lineup_members l on l.player_id=p.id and l.club_id=p.club_id "
        "where p.club_id=:c and p.status='owned' order by p.rating desc, p.id"), {"c": club}).mappings().all()
    return [{**dict(r), "id": str(r["id"])} for r in rows]


def saved_lineup(players: list[dict[str, Any]]) -> tuple[list[str], list[str]]:
    xi = sorted((p for p in players if p["slot"] == "XI"), key=lambda p: p["ordinal"])
    bench = sorted((p for p in players if p["slot"] == "bench"), key=lambda p: p["ordinal"])
    return [p["id"] for p in xi], [p["id"] for p in bench]


def _brief(p: dict[str, Any]) -> dict[str, Any]:
    return {"id": p["id"], "name": p["name"], "role": p["role"], "rating": p["rating"]}


def _engine_order(byid: dict[str, dict[str, Any]], xi: list[str]) -> list[str]:
    return sorted(xi, key=lambda i: (_ORDER.get(byid[i]["role"], 7), -byid[i]["batting"], i))


def _bench_for(players: list[dict[str, Any]], xi: list[str]) -> list[str]:
    ids = set(xi)
    return [p["id"] for p in sorted(players, key=lambda p: (-p["rating"], p["id"])) if p["id"] not in ids][:5]


def recommend(players: list[dict[str, Any]], variant: Variant = "balanced") -> dict[str, Any]:
    """The engine's own default XI (ability + roles), optionally leaning towards spin or pace by swapping the
    weakest bowler of the other type for the best unpicked one, keeping at least one of each."""
    byid = {p["id"]: p for p in players}
    # Equal ratings are broken by id inside the engine. Prefix ids so ties keep the manager's current XI and
    # bench: a recommendation only differs from the saved line-up when it is actually better.
    tier = {p["id"]: "0" if p.get("slot") == "XI" else "1" if p.get("slot") == "bench" else "2" for p in players}
    keyed = [{**p, "id": tier[p["id"]] + p["id"]} for p in sorted(players, key=lambda p: tier[p["id"]])]
    kx, kb = v3.default_lineup(keyed)  # type: ignore[no-untyped-call]
    xi, bench = [i[1:] for i in kx], [i[1:] for i in kb]
    swapped: str | None = None
    if variant != "balanced":
        want, other = ("Spinner", "Fast bowler") if variant == "spin" else ("Fast bowler", "Spinner")
        spare = sorted((p for p in players if p["id"] not in xi and p["role"] == want),
                       key=lambda p: (-p["rating"], p["id"]))
        out = sorted((byid[i] for i in xi if byid[i]["role"] == other), key=lambda p: (p["rating"], p["id"]))
        if spare and len(out) >= 2:
            cand = _engine_order(byid, [spare[0]["id"] if i == out[0]["id"] else i for i in xi])
            cb = _bench_for(players, cand)
            if v3.valid_xi(players, cand, cb):  # type: ignore[no-untyped-call]
                xi, bench, swapped = cand, cb, spare[0]["id"]
    ranks: dict[str, int] = {}
    for role in rules.ROLE_ORDER:
        for n, p in enumerate(sorted((p for p in players if p["role"] == role),
                                     key=lambda p: (-p["rating"], p["id"])), start=1):
            ranks[p["id"]] = n

    def why(pid: str) -> str:
        p = byid[pid]
        if pid == swapped:
            return f"Extra {'spinner' if variant == 'spin' else 'fast bowler'} for a {variant} pitch (your call)"
        n = ranks[pid]
        best = "Best" if n == 1 else f"{n}{'nd' if n == 2 else 'rd' if n == 3 else 'th'} best"
        return f"{best} {p['role'].lower()} in your squad"
    return {"variant": variant,
            "xi": [{**_brief(byid[i]), "why": why(i)} for i in xi],
            "bench": [_brief(byid[i]) for i in bench]}


def bench_cover(players: list[dict[str, Any]], xi: list[str]) -> list[dict[str, Any]]:
    """For each starter: the best player outside the XI who could replace them (same role first, else same
    kind of player), and the rating drop."""
    ids = set(xi)
    byid = {p["id"]: p for p in players}
    rest = sorted((p for p in players if p["id"] not in ids), key=lambda p: (-p["rating"], p["id"]))
    out = []
    for pid in xi:
        s = byid.get(pid)
        if s is None:
            continue
        same = next((p for p in rest if p["role"] == s["role"]), None)
        alt = same or next((p for p in rest if rules.group(p["role"]) == rules.group(s["role"])), None)
        out.append({"starter": _brief(s), "replacement": _brief(alt) if alt else None,
                    "cover": "same_role" if same else ("same_kind" if alt else "none"),
                    "drop": (s["rating"] - alt["rating"]) if alt else None})
    return out


def _weaknesses(players: list[dict[str, Any]], counts: dict[str, int], xi: list[str],
                probs: list[str]) -> list[dict[str, str]]:
    w: list[dict[str, str]] = []
    n = len(players)
    if probs:
        w.append({"code": "lineup_invalid", "severity": "high",
                  "message": f"Your saved line-up can't be used: {probs[0]} The best legal XI plays "
                             "automatically until you fix it."})
    keepers = counts["Wicketkeeper"]
    if keepers == 0:
        w.append({"code": "no_keeper", "severity": "high",
                  "message": "No wicketkeeper. You can't field a legal XI until you sign one."})
    elif keepers == 1:
        w.append({"code": "one_keeper", "severity": "high",
                  "message": "Only one wicketkeeper. Without a backup you can't sell them, and you have no "
                             "cover in the XI."})
    bowling = sum(counts[r] for r in rules.BOWLING_ROLES)
    if bowling < 7:
        w.append({"code": "thin_bowling", "severity": "medium" if bowling >= 6 else "high",
                  "message": f"{bowling} bowling options in the squad. Every XI needs 5, so there is little "
                             "cover for form or an Impact Player swap."})
    if counts["Spinner"] == 0:
        w.append({"code": "no_spinner", "severity": "medium",
                  "message": "No specialist spinner. Spinners are more dangerous on spin pitches, which you "
                             "only learn at kick-off."})
    if counts["Fast bowler"] == 0:
        w.append({"code": "no_fast", "severity": "medium",
                  "message": "No specialist fast bowler. Fast bowlers are more dangerous on pace pitches."})
    if sum(counts[r] for r in rules.BATTERS) < 5:
        w.append({"code": "thin_batting", "severity": "medium",
                  "message": "Fewer than 5 specialist batters. Your lower order will bat more often."})
    byid = {p["id"]: p for p in players}
    rest = [p for p in players if p["id"] not in set(xi)]
    for pid in xi:
        s = byid.get(pid)
        if s is None:
            continue
        better = max((p for p in rest if p["role"] == s["role"]), key=lambda p: p["rating"], default=None)
        if better and better["rating"] - s["rating"] >= 5:
            w.append({"code": "better_unpicked", "severity": "low",
                      "message": f"{better['name']} (rated {better['rating']}) is not in your XI, while "
                                 f"{s['name']} ({s['rating']}) plays as {s['role'].lower()}."})
    if n <= MIN_ROSTER:
        w.append({"code": "at_minimum", "severity": "low",
                  "message": f"You have the minimum {MIN_ROSTER} players, so you can't sell or release anyone "
                             "until you sign another."})
    elif n >= MAX_ROSTER:
        w.append({"code": "at_maximum", "severity": "low",
                  "message": f"Your squad is full ({MAX_ROSTER}). Sell or release a player before bidding."})
    return w


FORM_NOTE = ("Form is each player's last five competitive matches, judged against their role, the match's "
             "scoring rate and the opposition. It is a hint: ability still matters most, and your XI only "
             "changes when you save it.")


def form_advice(players: list[dict[str, Any]], xi: list[str], forms: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """In-form players outside the XI and out-of-form players in it (form-v1). Advice only."""
    ids = set(xi)
    byid = {p["id"]: p for p in players}

    def pick(p: dict[str, Any], why: str) -> dict[str, Any]:
        f = forms[p["id"]]
        return {**_brief(p), "label": f["label"], "label_text": fm.LABELS[f["label"]], "score": f["score"],
                "why": why}

    def same_group(p: dict[str, Any], inside: bool) -> list[dict[str, Any]]:
        return [q for q in players if (q["id"] in ids) == inside and q["id"] != p["id"]
                and rules.group(q["role"]) == rules.group(p["role"])]

    hot = sorted((p for p in players if p["id"] not in ids and forms[p["id"]]["label"] in ("hot", "good")),
                 key=lambda p: (-forms[p["id"]]["score"], -p["rating"], p["id"]))[:3]
    cold = sorted((byid[i] for i in xi if i in byid and forms[i]["label"] in ("poor", "cold")),
                  key=lambda p: (forms[p["id"]]["score"], p["rating"], p["id"]))[:3]
    unpicked = []
    for p in hot:
        rivals = sorted(same_group(p, True), key=lambda q: (forms[q["id"]]["score"], q["rating"], q["id"]))
        r = rivals[0] if rivals else None
        why = f"{fm.LABELS[forms[p['id']]['label']]} over {forms[p['id']]['sample']} matches."
        if r is not None and forms[r["id"]]["score"] < forms[p["id"]]["score"]:
            why += f" Could come in for {r['name']} ({fm.LABELS[forms[r['id']]['label']].lower()}, rated {r['rating']})."
        unpicked.append(pick(p, why))
    picked = []
    for p in cold:
        alts = sorted(same_group(p, False), key=lambda q: (-forms[q["id"]]["score"], -q["rating"], q["id"]))
        a = alts[0] if alts else None
        why = f"{fm.LABELS[forms[p['id']]['label']]} over {forms[p['id']]['sample']} matches."
        why += (f" Best cover: {a['name']} ({fm.LABELS[forms[a['id']]['label']].lower()}, rated {a['rating']})."
                if a is not None else " No cover in the same role group.")
        picked.append(pick(p, why))
    return {"policy": fm.FORM.version, "in_form_unpicked": unpicked, "out_of_form_picked": picked,
            "in_form_picked": sum(1 for i in xi if i in forms and forms[i]["label"] in ("hot", "good")),
            "note": FORM_NOTE}


def analysis(conn: Connection, club: UUID, variant: Variant = "balanced") -> dict[str, Any]:
    players = squad(conn, club)
    xi, bench = saved_lineup(players)
    probs = rules.problems(players, xi, bench)
    counts = {r: 0 for r in rules.ROLE_ORDER}
    in_xi = {r: 0 for r in rules.ROLE_ORDER}
    for p in players:
        counts[p["role"]] = counts.get(p["role"], 0) + 1
        if p["slot"] == "XI":
            in_xi[p["role"]] = in_xi.get(p["role"], 0) + 1
    byid = {p["id"]: p for p in players}
    sel = [byid[i] for i in xi if i in byid]
    top_bowl = sorted((p["bowling"] for p in sel if p["role"] in rules.BOWLING_ROLES), reverse=True)[:5]

    def avg(v: list[int]) -> int | None:
        return round(sum(v) / len(v)) if v else None
    rec = recommend(players, variant) if len(players) >= 16 else None
    if rec is not None:
        rx = [p["id"] for p in rec["xi"]]
        rec["changes"] = {"added": [i for i in rx if i not in xi], "removed": [i for i in xi if i not in rx]}
    return {
        "capacity": {"count": len(players), "min": MIN_ROSTER, "max": MAX_ROSTER,
                     "can_sell": len(players) > MIN_ROSTER, "can_buy": len(players) < MAX_ROSTER},
        "roles": [{"role": r, "group": rules.group(r), "count": counts[r], "in_xi": in_xi[r],
                   "typical_in_xi": TEMPLATE[r]} for r in rules.ROLE_ORDER],
        "groups": {g.replace("-", "_"): sum(counts[r] for r in rules.ROLE_ORDER if rules.group(r) == g)
                   for g in ("batting", "keeping", "all-rounder", "bowling")},
        "strength": {"squad_rating": avg([p["rating"] for p in players]),
                     "xi_rating": avg([p["rating"] for p in sel]),
                     "batting": avg([p["batting"] for p in sel[:7]]),
                     "bowling": avg(top_bowl),
                     "fielding": avg([p["fielding"] for p in sel])},
        "lineup_valid": not probs,
        "problems": probs,
        "weaknesses": _weaknesses(players, counts, xi, probs),
        "bench": bench_cover(players, xi),
        "recommended": rec,
        "form": form_advice(players, xi, fm.forms_for(conn, players)),
        "note": NOTE,
    }
