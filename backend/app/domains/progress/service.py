"""Tutorial checklist and manager profile. Nothing here is stored or client-reported: every step,
achievement and the reputation score is derived on read from records only the server writes
(accepted request receipts, training events, bids, season entries, immutable match results, rewards,
player history). Reading twice gives the same answer, so there is nothing to award, double-award or
reverse. Cosmetic only: reputation and achievements never change play, prices or rewards.
Public-profile rule: this view carries no email, balances, prices or transactions."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

POLICY_VERSION = "progress-v1"

# key, title, hint, tab to open, guest_locked, SQL returning the first time (or null) it happened.
_STEPS: tuple[tuple[str, str, str, str, bool, str], ...] = (
    ("identity", "Make the club yours", "Pick a crest, kit colours and your manager avatar.", "club", False,
     ("select min(created_at) from request_receipts where principal=:a and operation='PUT /v1/club/identity' "
     "and http_status=200")),
    ("lineup", "Pick your XI", "Choose 11 players and 5 on the bench.", "squad", False,
     ("select min(created_at) from request_receipts where principal=:a and operation='PUT /v1/club/lineup' "
     "and http_status=200")),
    ("tactics", "Set a match plan", "Choose how your side bats and bowls.", "squad", False,
     "select updated_at from club_tactics where club_id=:c"),
    ("train", "Train a player", "One session per player each week.", "squad", False,
     "select min(created_at) from training_events where club_id=:c"),
    ("bid", "Bid in an auction", "Find a player in the Market and place a bid.", "market", True,
     "select min(created_at) from bid_history where bidder_club_id=:c"),
    ("league", "Join a league", "Enter a public league or one a friend invites you to.", "league", True,
     "select min(joined_at) from season_members where club_id=:c"),
    ("match", "Play a match", "Watch live or let your saved plan play.", "league", True,
     ("select min(m.created_at) from matches m join fixture_clubs f on f.fixture_id=m.fixture_id "
     "where f.club_id=:c")),
)


def tutorial(conn: Connection, club_id: UUID, account_id: UUID, is_guest: bool) -> dict[str, Any]:
    steps = []
    for key, title, hint, tab, guest_locked, sql in _STEPS:
        at = conn.execute(text(sql), {"c": club_id, "a": account_id}).scalar()
        state = "done" if at is not None else ("locked" if guest_locked and is_guest else "todo")
        steps.append({"key": key, "title": title, "hint": hint, "tab": tab, "state": state})
    done = sum(s["state"] == "done" for s in steps)
    return {"policy_version": POLICY_VERSION, "steps": steps, "done": done, "total": len(steps)}


# Reputation: transparent points from results only. Tiers are labels, not perks.
_POINTS = {"win": 10, "tie": 4, "title": 150, "runner_up": 60, "season": 20}
TIERS = ((0, "Newcomer"), (100, "Local name"), (300, "Regional force"), (700, "National contender"),
         (1500, "Legend"))

_ACHIEVEMENTS: tuple[tuple[str, str, str, str], ...] = (
    ("first_win", "First win", "Win a match.",
     "select created_at from matches where winner_club_id=:c order by created_at offset 0 limit 1"),
    ("ten_wins", "Ten up", "Win 10 matches.",
     "select created_at from matches where winner_club_id=:c order by created_at offset 9 limit 1"),
    ("first_season", "On the fixture list", "Finish a league season.",
     "select min(r.created_at) from season_rewards r where r.club_id=:c"),
    ("champion", "Champions", "Win a league title.",
     "select min(created_at) from season_rewards where club_id=:c and kind='champion'"),
    ("first_signing", "Hammer falls", "Sign a player at auction.",
     "select min(effective_at) from player_history where club_id=:c and reason='auction'"),
    ("first_trade", "Deal done", "Complete a trade with another club.",
     ("select min(closed_at) from trade_offers where status='accepted' and (proposer_club_id=:c "
     "or recipient_club_id=:c)")),
    ("scout_find", "Eye for talent", "Sign a young prospect from your scout.",
     "select min(effective_at) from player_history where club_id=:c and reason='scout_sign'"),
    ("coach", "Coach's notebook", "Run 10 training sessions.",
     "select created_at from training_events where club_id=:c order by created_at offset 9 limit 1"),
)


def profile(conn: Connection, club_id: UUID) -> dict[str, Any]:
    r = conn.execute(text(
        "select (select count(*) from matches where winner_club_id=:c) as wins, "
        "(select count(*) from matches m join fixture_clubs f on f.fixture_id=m.fixture_id "
        "  where f.club_id=:c and m.outcome='tie') as ties, "
        "(select count(*) from matches m join fixture_clubs f on f.fixture_id=m.fixture_id "
        "  where f.club_id=:c and m.outcome<>'no_contest') as played, "
        "(select count(*) from season_rewards where club_id=:c and kind='champion') as titles, "
        "(select count(*) from season_rewards where club_id=:c and kind='runner_up') as runner_ups, "
        "(select count(*) from season_rewards where club_id=:c) as seasons"), {"c": club_id}).mappings().one()
    score = (r["wins"] * _POINTS["win"] + r["ties"] * _POINTS["tie"] + r["titles"] * _POINTS["title"]
             + r["runner_ups"] * _POINTS["runner_up"] + r["seasons"] * _POINTS["season"])
    tier = next(name for floor, name in reversed(TIERS) if score >= floor)
    nxt = next((floor for floor, _ in TIERS if floor > score), None)
    achievements = []
    for key, title, how, sql in _ACHIEVEMENTS:
        at = conn.execute(text(sql), {"c": club_id}).scalar()
        achievements.append({"key": key, "title": title, "how": how, "earned": at is not None, "earned_at": at})
    return {"policy_version": POLICY_VERSION,
            "reputation": {"score": score, "tier": tier, "next_tier_at": nxt},
            "record": {"played": r["played"], "wins": r["wins"], "ties": r["ties"], "titles": r["titles"]},
            "achievements": achievements}
