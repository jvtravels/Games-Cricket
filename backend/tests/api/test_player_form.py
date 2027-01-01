"""Player form (spec section 11, policy form-v1): rules, reads, selection advice and the default-off
simulation effect with its balancing evidence."""
import copy
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domains.leagues.season_run import _team, fast_forward
from app.domains.players import form
from app.engine.v7 import engine as v7
from tests.api import test_season_play
from tests.api.conftest import auth
from tests.api.test_season_play import _get, _started

mk = test_season_play.mk
PRIVATE = ("potential", "retire_age", "email", "seed", "purse", "balance", "growth")
NOW = datetime(2027, 1, 1, 12, tzinfo=UTC)


def _m(days: float = 1, **kw: Any) -> dict[str, Any]:
    base = {"played_at": NOW - timedelta(days=days), "batted": True, "runs": 26, "balls": 20, "out": True,
            "bowl_balls": 0, "bowl_runs": 0, "wickets": 0, "bat_pos": 2, "team_rating": 70, "opp_rating": 70,
            "par_sr": 130.0, "won": False, "fixture_id": uuid.uuid4(), "opponent": "X"}
    return {**base, **kw}


# ------------------------------------------------------------------------------------------- rules

def test_no_data_and_too_few_matches_are_neutral() -> None:
    f = form.compute("Opener", [], NOW)
    assert (f["label"], f["score"], f["sample"], f["trend"]) == ("neutral", 0.0, 0, "flat")
    hot = [_m(runs=80, balls=40, out=False, days=d) for d in (1, 2)]
    f = form.compute("Opener", hot, NOW)
    assert f["label"] == "neutral" and f["score"] == 0.0 and f["sample"] == 2
    assert "2 of 3 matches" in f["reason"]


def test_only_eligible_matches_count_and_the_window_is_five() -> None:
    did_nothing = _m(batted=False, runs=0, balls=0, out=False)
    rows = [did_nothing] + [_m(days=d, runs=60, balls=35) for d in range(2, 10)]
    f = form.compute("Opener", rows, NOW)
    assert f["sample"] == 5 and len(f["last5"]) == 5
    assert all(m["score"] is not None for m in f["last5"])


def test_batting_is_judged_against_the_role_not_raw_runs() -> None:
    # 18 off 10 is a fine finisher's cameo at 7 but a modest opener's innings at 2.
    finisher = form.bat_score(_m(runs=18, balls=10, bat_pos=7), "Finisher")
    opener = form.bat_score(_m(runs=18, balls=10, bat_pos=2), "Opener")
    assert finisher is not None and opener is not None and finisher > 0 > opener
    # An anchor scoring at par strike rate is fine; a finisher at the same rate is below what the role needs.
    anchor = form.bat_score(_m(runs=26, balls=21, bat_pos=3), "Anchor")
    slow_fin = form.bat_score(_m(runs=14, balls=11, bat_pos=6), "Finisher")
    assert anchor is not None and slow_fin is not None and anchor > slow_fin
    # Strike rate is relative to the match: 30 off 25 is quick on a slow day and slow on a fast one.
    slow_day = form.bat_score(_m(runs=30, balls=25, par_sr=100.0), "Opener")
    fast_day = form.bat_score(_m(runs=30, balls=25, par_sr=170.0), "Opener")
    assert slow_day is not None and fast_day is not None and slow_day > fast_day
    assert form.bat_score(_m(batted=False, runs=0, balls=0, out=False), "Opener") is None


def test_bowling_uses_wickets_and_economy_against_par() -> None:
    tidy = form.bowl_score(_m(bowl_balls=24, bowl_runs=20, wickets=1))
    costly = form.bowl_score(_m(bowl_balls=24, bowl_runs=50, wickets=1))
    three = form.bowl_score(_m(bowl_balls=24, bowl_runs=30, wickets=3))
    assert tidy is not None and costly is not None and three is not None and three > tidy > 0 > costly
    # The same figures are better on a high-scoring day.
    assert form.bowl_score(_m(bowl_balls=24, bowl_runs=36, wickets=1, par_sr=170)) > \
        form.bowl_score(_m(bowl_balls=24, bowl_runs=36, wickets=1, par_sr=110))  # type: ignore[operator]
    assert form.bowl_score(_m(bowl_balls=5, bowl_runs=2)) is None  # under an over


def test_opposition_strength_scales_the_score() -> None:
    good = {"runs": 55, "balls": 35, "out": False}
    vs_strong = form.bat_score(_m(**good, team_rating=66, opp_rating=78), "Opener")
    vs_even = form.bat_score(_m(**good), "Opener")
    vs_weak = form.bat_score(_m(**good, team_rating=78, opp_rating=66), "Opener")
    assert vs_strong > vs_even > vs_weak > 0  # type: ignore[operator]
    bad = {"runs": 2, "balls": 6, "out": True}
    assert form.bat_score(_m(**bad, team_rating=66, opp_rating=78), "Opener") > \
        form.bat_score(_m(**bad, team_rating=78, opp_rating=66), "Opener")  # type: ignore[operator]
    # Old rows with no context are read as even.
    assert form.bat_score(_m(**good, team_rating=None, opp_rating=None), "Opener") == vs_even


def test_form_recovers_towards_neutral_after_a_break() -> None:
    rows = lambda gap: [_m(days=gap + d, runs=70, balls=38, out=False) for d in range(5)]
    fresh, week, month = (form.compute("Opener", rows(g), NOW) for g in (1, 10, 40))
    assert fresh["label"] == "hot"
    assert fresh["score"] > week["score"] > month["score"] > 0
    assert month["label"] in ("neutral", "good") and "Easing back" in month["reason"]
    assert form.recovery(3) == 1.0 and form.recovery(13) == 0.5


def test_trend_labels_and_role_weights() -> None:
    rising = [_m(days=1, runs=70, balls=38), _m(days=2, runs=60, balls=36)] + \
        [_m(days=d, runs=3, balls=9) for d in (3, 4, 5)]
    assert form.compute("Opener", rising, NOW)["trend"] == "up"
    falling = list(reversed([_m(days=6 - i, **r) for i, r in enumerate(
        [{"runs": 70, "balls": 38}] * 3 + [{"runs": 3, "balls": 9}] * 2)]))
    falling.sort(key=lambda m: m["played_at"], reverse=True)
    assert form.compute("Opener", falling, NOW)["trend"] == "down"
    # A bowler's match is mostly their bowling; a batter's mostly their batting.
    assert form.match_score(-6, 6, "Fast bowler") > 0 > form.match_score(-6, 6, "Opener")  # type: ignore[operator]
    assert form.match_score(None, None, "Spinner") is None


def test_effect_is_bounded() -> None:
    assert [form.effect(v) for v in (-10, -8, -4, -3.9, 0, 3.9, 4, 7.9, 8, 10, None)] == \
        [-2, -2, -1, 0, 0, 0, 1, 1, 2, 2, 0]
    assert all(abs(form.effect(v / 10)) <= form.FORM.effect_cap for v in range(-100, 101))


# ------------------------------------------------------------------------- balancing evidence (pure)

def _winrate(boost_a: int, n: int = 300) -> float:
    """Team A and team B are the same players; A gets `boost_a` on batting and bowling."""
    wins = 0
    for seed in range(n):
        sq = v7.squad("P", seed)
        a = copy.deepcopy(sq)
        for p in a:
            p["batting"] = min(99, max(0, p["batting"] + boost_a))
            p["bowling"] = min(99, max(0, p["bowling"] + boost_a))
        b = [{**copy.deepcopy(p), "id": "Q" + p["id"][1:]} for p in sq]
        m = v7.new_match(f"bal{seed}", {"id": "A", "name": "A", "players": a}, {"id": "B", "name": "B", "players": b},
                         f"form-bal-{seed}")
        v7.play(m)
        wins += 1 if m["winner"] == 0 else 0
    return wins / n


def test_form_effect_is_small_against_ability() -> None:
    """Balancing evidence for form-v1. The largest possible form swing (every player +2) moves the win rate
    far less than a real ability gap (+8), so form helps decisions without overpowering ability."""
    even, max_form, ability = _winrate(0), _winrate(2), _winrate(8)
    print(f"form-v1 balance: even={even:.3f} max_form(+2)={max_form:.3f} ability(+8)={ability:.3f}")
    assert 0.38 <= even <= 0.62
    assert max_form - even < 0.12
    assert ability - even > 2 * (max_form - even)


# ------------------------------------------------------------------------------- database and API

def _season(client: TestClient, mk, engine: Engine) -> tuple[str, list[Any]]:  # type: ignore[no-untyped-def]
    sid, ms = _started(client, mk, engine, 4)
    fast_forward(engine, uuid.UUID(sid))
    return sid, ms


def test_results_record_form_context(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    _season(client, mk, engine)
    with engine.begin() as c:
        rows = c.execute(text("select * from player_match_stats")).mappings().all()
    assert rows
    assert all(r["team_rating"] is not None and r["opp_rating"] is not None for r in rows)
    batted = [r for r in rows if r["batted"]]
    assert batted and all(r["bat_pos"] is not None and 1 <= r["bat_pos"] <= 11 for r in batted)
    assert {1, 2} <= {r["bat_pos"] for r in batted}
    assert all(r["bat_pos"] is None for r in rows if not r["batted"])


def test_form_endpoints_and_privacy(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    _sid, ms = _season(client, mk, engine)
    with engine.begin() as c:
        pid = c.execute(text("select player_id from player_match_stats group by player_id "
                             "order by count(*) desc, player_id limit 1")).scalar_one()
    r = ms[2].c.get(f"/v1/players/{pid}/form", headers=auth(ms[2].tok))  # public match facts: any manager
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["policy"] == "form-v1" and len(body["last5"]) <= 5 and body["sample"] == len(body["last5"])
    assert body["label"] in ("hot", "good", "neutral", "poor", "cold") and -10 <= body["score"] <= 10
    assert all(m["opponent"] for m in body["last5"])
    assert not any(k in r.text for k in PRIVATE)
    assert ms[0].c.get(f"/v1/players/{uuid.uuid4()}/form", headers=auth(ms[0].tok)).status_code == 404

    mine = _get(ms[0], "/v1/club/form")
    with engine.begin() as c:
        owned = c.execute(text("select count(*) from players where club_id=:c and status='owned'"),
                          {"c": uuid.UUID(ms[0].cid)}).scalar_one()
    assert len(mine["items"]) == owned and mine["policy"] == "form-v1"

    a = _get(ms[0], "/v1/club/squad/analysis")
    assert a["form"]["policy"] == "form-v1" and "hint" in a["form"]["note"]
    xi = set(_get(ms[0], "/v1/club/lineup")["xi"])
    assert all(p["id"] not in xi and p["label"] in ("hot", "good") for p in a["form"]["in_form_unpicked"])
    assert all(p["id"] in xi and p["label"] in ("poor", "cold") for p in a["form"]["out_of_form_picked"])


def test_player_without_matches_is_neutral(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    _sid, ms = _started(client, mk, engine, 4)  # season started, nothing played yet
    items = _get(ms[0], "/v1/club/form")["items"]
    assert items and all(i["label"] == "neutral" and i["score"] == 0 and i["sample"] == 0 for i in items)
    assert _get(ms[0], "/v1/club/squad/analysis")["form"]["in_form_unpicked"] == []


def _flag(engine: Engine, on: bool) -> None:
    with engine.begin() as c:
        c.execute(text("update feature_flags set enabled=:on where name='form_effects'"), {"on": on})


def test_flag_is_off_by_default_and_off_changes_nothing(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    _sid, ms = _season(client, mk, engine)
    with engine.begin() as c:
        assert c.execute(text("select enabled from feature_flags where name='form_effects'")).scalar_one() is False
        team = _team(c, uuid.UUID(ms[0].cid))
        db = {str(r["id"]): r for r in c.execute(text(
            "select id, batting, bowling, form from players where club_id=:c and status='owned'"),
            {"c": uuid.UUID(ms[0].cid)}).mappings()}
    assert team is not None and "form_policy" not in team
    assert all((p["batting"], p["bowling"], p["form"]) == (db[p["id"]]["batting"], db[p["id"]]["bowling"],
                                                          db[p["id"]]["form"]) for p in team["players"])


def test_flag_on_nudges_skills_by_at_most_two(client: TestClient, mk, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    _sid, ms = _season(client, mk, engine)
    _flag(engine, True)
    try:
        with engine.begin() as c:
            for club in (uuid.UUID(m.cid) for m in ms):
                team = _team(c, club)
                assert team is not None and team["form_policy"] == "form-v1"
                db = {str(r["id"]): r for r in c.execute(text(
                    "select id, batting, bowling from players where club_id=:c and status='owned'"),
                    {"c": club}).mappings()}
                for p in team["players"]:
                    assert abs(p["batting"] - db[p["id"]]["batting"]) <= 2
                    assert abs(p["bowling"] - db[p["id"]]["bowling"]) <= 2
                    assert -10 <= p["form"] <= 10
            # The players table itself never changes: the nudge lives only in the match's stored team.
            assert c.execute(text("select count(*) from players where form<>0")).scalar_one() == 0
    finally:
        _flag(engine, False)
