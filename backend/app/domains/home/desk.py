"""Home desk: the manager's daily control centre in one read.

Everything is derived on the server from stored records: nothing here is client-reported and nothing is
written. Private values stay out: no retire_age (only public age), no max bids, no seed, no potential.
Each attention item names the screen that fixes it. Recommendations are optional and always say why."""
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, text

from app.domains.leagues.invites import pending_count
from app.domains.leagues.schedule import calendar
from app.domains.players.starter import MAX_ROSTER, MIN_ROSTER
from app.domains.players.training import current_week
from app.domains.progress.service import profile

BOWLER_ROLES = ("Fast bowler", "Spinner", "All-rounder")
RETIRE_WATCH_AGE = 34          # public age only; the real retire_age stays private
RETIRE_WATCH_RATING = 70
ENDING_SOON_MIN = 60
TACTICS_WARN_HOURS = 48

QUICK_ACTIONS = [
    {"key": "train", "label": "Train players", "route": "s17"},
    {"key": "prepare", "label": "Prepare next match", "route": "s18"},
    {"key": "market", "label": "Browse the market", "route": "market"},
    {"key": "leagues", "label": "Discover leagues", "route": "s22"},
]


def _abbr(name: str) -> str:
    words = [w for w in name.replace("-", " ").split() if w[:1].isalnum()]
    a = "".join(w[0] for w in words[:3]).upper()
    return a if len(a) >= 2 else name[:3].upper()


def _plural(n: int, word: str) -> str:
    return f"{n} {word}" if n == 1 else f"{n} {word}s"


def _xi(conn: Connection, club: UUID) -> dict[str, int]:
    r = conn.execute(text(
        "select count(*) as n, count(*) filter (where p.role='Wicketkeeper') as keepers, "
        "count(*) filter (where p.role = any(:b)) as bowlers from lineup_members l "
        "join players p on p.id=l.player_id and p.club_id=l.club_id and p.status='owned' "
        "where l.club_id=:c and l.kind='XI'"), {"c": club, "b": list(BOWLER_ROLES)}).mappings().one()
    return {k: int(v) for k, v in r.items()}


def _badge(conn: Connection, club: UUID) -> dict[str, str]:
    """Public club identity (name, crest, kit). Shown to opponents the same way it is to the owner."""
    r = conn.execute(text("select name, crest, kit_primary, kit_secondary, kit_pattern from clubs where id=:c"),
                     {"c": club}).mappings().one()
    return dict(r)


def _next_match(conn: Connection, club: UUID, xi: dict[str, int], tactics: bool) -> dict[str, Any] | None:
    cal = calendar(conn, club)
    if not cal:
        return None
    f = cal[0]
    home = f["home_club_id"] == club
    opp = f["away_name"] if home else f["home_name"]
    prep = {"xi_ok": xi["n"] == 11, "keeper_ok": xi["keepers"] >= 1, "bowlers_ok": xi["bowlers"] >= 5,
            "tactics_saved": tactics}
    return {"fixture_id": f["id"], "season_id": f["season_id"], "league_name": f["league_name"], "stage": f["stage"], "round": f["round"],
            "scheduled_at": f["scheduled_at"], "status": f["status"], "side": "home" if home else "away",
            "home_name": f["home_name"], "away_name": f["away_name"], "opponent_name": opp,
            "opponent_id": f["away_club_id"] if home else f["home_club_id"],
            "opponent_abbr": _abbr(str(opp)),
            "opponent_badge": f["away_badge"] if home else f["home_badge"],
            "prep": {**prep, "ready": all(prep.values())}}


def _last_result(conn: Connection, club: UUID) -> dict[str, Any] | None:
    r = conn.execute(text(
        "select f.id, f.season_id, l.name as league_name, f.home_club_id, h.name as home_name, a.name as away_name, "
        "m.outcome, m.winner_club_id, m.home_runs, m.home_wickets, m.away_runs, m.away_wickets, m.created_at "
        "from matches m join fixtures f on f.id=m.fixture_id join seasons s on s.id=f.season_id "
        "join leagues l on l.id=s.league_id join clubs h on h.id=f.home_club_id "
        "join clubs a on a.id=f.away_club_id where (f.home_club_id=:c or f.away_club_id=:c) "
        "order by m.created_at desc limit 1"), {"c": club}).mappings().one_or_none()
    if r is None:
        return None
    home = r["home_club_id"] == club
    h, a = (r["home_runs"], r["home_wickets"]), (r["away_runs"], r["away_wickets"])
    mine, theirs = (h, a) if home else (a, h)
    outcome = ("no_contest" if r["outcome"] == "no_contest" else "tie" if r["outcome"] == "tie"
               else "won" if r["winner_club_id"] == club else "lost")
    return {"fixture_id": r["id"], "season_id": r["season_id"], "league_name": r["league_name"],
            "opponent_name": r["away_name"] if home else r["home_name"], "outcome": outcome,
            "my_score": f"{mine[0]}/{mine[1]}", "their_score": f"{theirs[0]}/{theirs[1]}", "at": r["created_at"]}


def _attention(conn: Connection, club: UUID, xi: dict[str, int], nxt: dict[str, Any] | None,
               tactics: bool) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []

    def add(key: str, pri: int, title: str, reason: str, label: str, route: str, count: int = 1) -> None:
        out.append({"key": key, "priority": pri, "title": title, "reason": reason, "action_label": label,
                    "route": route, "count": count})

    if xi["n"] < 11:
        add("xi_incomplete", 1, "Playing XI is incomplete", f"Only {xi['n']} of 11 players are picked.",
            "Pick your XI", "s18")
    if xi["keepers"] == 0:
        add("no_keeper", 1, "No wicketkeeper in the XI", "A side must field a wicketkeeper.", "Pick a keeper", "s18")
    if xi["bowlers"] < 5:
        add("few_bowlers", 1, "Not enough bowling options",
            f"The XI has {_plural(xi['bowlers'], 'bowler')}; at least 5 are needed.", "Fix the XI", "s18")
    outbid = int(conn.execute(text(
        "select count(*) from auctions a where a.status='open' and a.leading_club_id is distinct from :c "
        "and exists (select 1 from bid_history b where b.auction_id=a.id and b.bidder_club_id=:c)"),
        {"c": club}).scalar_one())
    if outbid:
        add("outbid", 1, "You have been outbid", f"Another manager leads {_plural(outbid, 'auction')} you bid on.",
            "Review my bids", "s11", outbid)
    ending = int(conn.execute(text(
        "select count(*) from auctions where status='open' and leading_club_id=:c "
        "and end_at < now() + make_interval(mins => :m)"), {"c": club, "m": ENDING_SOON_MIN}).scalar_one())
    if ending:
        add("auction_ending", 2, "Auction ending soon",
            f"You lead {_plural(ending, 'auction')} closing within an hour.", "Watch it", "s11", ending)
    watched = conn.execute(text(  # watched with the ending alert on, not mine to sell and not already led by me
        "select a.id from auction_watches w join auctions a on a.id=w.auction_id where w.club_id=:c "
        "and w.ending_alert and a.status='open' and a.seller_club_id<>:c "
        "and a.leading_club_id is distinct from :c and a.end_at < now() + make_interval(mins => :m) "
        "order by a.end_at"), {"c": club, "m": ENDING_SOON_MIN}).scalars().all()
    if watched:
        add("watch_ending", 2, "Watched auction ending soon",
            f"{_plural(len(watched), 'auction')} you are watching {'closes' if len(watched) == 1 else 'close'} "
            "within an hour.", "Place a bid" if len(watched) == 1 else "See watchlist",
            f"bid?l={watched[0]}" if len(watched) == 1 else "watch", len(watched))
    if nxt and not tactics and nxt["status"] == "scheduled":
        soon = conn.execute(text("select :t < now() + make_interval(hours => :h)"),
                            {"t": nxt["scheduled_at"], "h": TACTICS_WARN_HOURS}).scalar_one()
        if soon:
            add("no_tactics", 2, "Next match has no saved plan",
                f"You play {nxt['opponent_name']} soon and have not set how your side bats and bowls.",
                "Set match plan", "s20")
    trades = int(conn.execute(text("select count(*) from trade_offers where recipient_club_id=:c and "
                                   "status='open' and expires_at > now()"), {"c": club}).scalar_one())
    if trades:
        add("trade_offer", 2, "Trade offer waiting", f"{_plural(trades, 'offer')} to answer before it expires.",
            "Review offers", "s14", trades)
    invites = pending_count(conn, club)
    if invites:
        add("league_invite", 2, "League invitation", f"{_plural(invites, 'invite')} from friends to join a league.",
            "See invites", "leagues", invites)
    friends = int(conn.execute(text("select count(*) from friendships where addressee_club_id=:c and "
                                    "status='pending'"), {"c": club}).scalar_one())
    if friends:
        add("friend_request", 3, "Friend request", f"{_plural(friends, 'manager')} asked to be friends.",
            "Answer", "club", friends)
    trainable = int(conn.execute(text(
        "select count(*) from players where club_id=:c and status='owned' and potential > rating and "
        "(last_training_week is null or last_training_week < :w)"), {"c": club, "w": current_week(conn)}).scalar_one())
    if trainable:
        add("training", 3, "Weekly training available",
            f"{_plural(trainable, 'player')} can still train this week.", "Train", "s17", trainable)
    old = conn.execute(text(
        "select name from players where club_id=:c and status='owned' and age >= :a and rating >= :r "
        "order by rating desc"), {"c": club, "a": RETIRE_WATCH_AGE, "r": RETIRE_WATCH_RATING}).scalars().all()
    if old:
        names = ", ".join(old[:2]) + (f" and {len(old) - 2} more" if len(old) > 2 else "")
        add("retiring", 3, "Key player nearing retirement",
            f"{names} {'is' if len(old) == 1 else 'are'} {RETIRE_WATCH_AGE} or older and may retire soon.",
            "Plan succession", "squad", len(old))
    return sorted(out, key=lambda a: a["priority"])


def _overview(conn: Connection, club: UUID) -> dict[str, Any]:
    b = {(r.currency, r.kind): int(r.balance) for r in conn.execute(text(
        "select currency, kind, balance from ledger_accounts where club_id=:c"), {"c": club})}
    squad = int(conn.execute(text("select count(*) from players where club_id=:c and status='owned'"),
                             {"c": club}).scalar_one())
    form = [("W" if w == club else "T" if o == "tie" else "L") for o, w in conn.execute(text(
        "select m.outcome, m.winner_club_id from matches m join fixture_clubs f on f.fixture_id=m.fixture_id "
        "where f.club_id=:c and m.outcome <> 'no_contest' order by m.created_at desc limit 5"), {"c": club})]
    active = int(conn.execute(text(
        "select count(*) from season_members sm join seasons s on s.id=sm.season_id where sm.club_id=:c "
        "and s.status in ('recruiting','active','playoffs')"), {"c": club}).scalar_one())
    rep = profile(conn, club)["reputation"]
    return {"squad_size": squad, "max_squad": MAX_ROSTER, "purse_available": b.get(("purse", "available"), 0),
            "purse_reserved": b.get(("purse", "escrow"), 0), "coins": b.get(("coins", "available"), 0),
            "form": form, "active_competitions": active, "reputation_tier": rep["tier"],
            "reputation_score": rep["score"]}


_VIA = {"auction": "at auction", "trade": "in a trade", "scout_sign": "from your scout"}


def _activity(conn: Connection, club: UUID, limit: int = 15) -> list[dict[str, Any]]:
    """Each row carries where it opens: `route` for a screen, plus `player_id` when the player is still mine.
    Rows about something that is no longer mine (a player traded away) open nothing."""
    p = {"c": club, "t": f"club:{club}", "n": limit}
    ev: list[dict[str, Any]] = []

    def mine(pid: Any, owner: Any, status: str) -> dict[str, Any]:
        ok = owner == club and status == "owned"
        return {"player_id": pid if ok else None, "route": "s16" if ok else None}

    for r in conn.execute(text(
            "select ph.reason, ph.effective_at, p.id, p.club_id, p.status, p.name from player_history ph "
            "join players p on p.id=ph.player_id "
            "where ph.club_id=:c and ph.to_status='owned' and ph.reason = any(:r) "
            "order by ph.effective_at desc limit :n"), {**p, "r": list(_VIA)}):
        ev.append({"kind": "acquired", "title": "Player acquired", "detail": f"{r.name} joined {_VIA[r.reason]}.",
                   "at": r.effective_at, **mine(r.id, r.club_id, r.status)})
    for r in conn.execute(text(  # players who left in a trade: the history row before the move was ours
            "select p.name, h.effective_at from (select player_id, club_id, reason, effective_at, "
            "lag(club_id) over (partition by player_id order by id) prev from player_history "
            "where player_id in (select player_id from player_history where club_id=:c)) h "
            "join players p on p.id=h.player_id where h.reason='trade' and h.prev=:c and h.club_id<>:c "
            "order by h.effective_at desc limit :n"), p):
        ev.append({"kind": "sold", "title": "Player traded away", "detail": f"{r.name} left in a trade.",
                   "at": r.effective_at, "route": None, "player_id": None})
    for r in conn.execute(text(
            "select kind, resource_id, created_at from outbox where topic=:t and kind = any(:k) "
            "order by seq desc limit :n"), {**p, "k": ["auction.sold", "bid.outbid", "auction.cancelled"]}):
        link = {"route": f"bid?l={r.resource_id}" if r.resource_id else None, "player_id": None}
        if r.kind == "auction.sold":
            ev.append({"kind": "sold", "title": "Player sold", "detail": "The sale was paid into your purse.",
                       "at": r.created_at, **link})
        else:
            ev.append({"kind": "refund", "title": "Bid released", "detail": "Your reserved purse came back.",
                       "at": r.created_at, **link})
    for r in conn.execute(text(
            "select f.id, f.season_id, m.outcome, m.winner_club_id, m.created_at, case when f.home_club_id=:c then a.name "
            "else h.name end as opp from matches m join fixtures f on f.id=m.fixture_id "
            "join clubs h on h.id=f.home_club_id join clubs a on a.id=f.away_club_id "
            "where (f.home_club_id=:c or f.away_club_id=:c) order by m.created_at desc limit :n"), p):
        word = ("No result" if r.outcome == "no_contest" else "Tied" if r.outcome == "tie"
                else "Won" if r.winner_club_id == club else "Lost")
        ev.append({"kind": "match", "title": f"{word} against {r.opp}", "detail": "See the scorecard.",
                   "at": r.created_at, "route": f"s37?f={r.id}&s={r.season_id}", "player_id": None})
    for r in conn.execute(text(
            "select t.skill, t.skill_before, t.skill_after, t.created_at, p.id, p.club_id, p.status, p.name "
            "from training_events t "
            "join players p on p.id=t.player_id where t.club_id=:c order by t.created_at desc limit :n"), p):
        up = r.skill_after > r.skill_before
        ev.append({"kind": "training", "title": "Attribute improved" if up else "Training completed",
                   "detail": f"{r.name}: {r.skill.replace('_', ' ')} {r.skill_before}"
                             + (f" to {r.skill_after}." if up else ", progress banked."), "at": r.created_at,
                   **mine(r.id, r.club_id, r.status)})
    for r in conn.execute(text(
            "select s.id, l.name, sm.joined_at from season_members sm join seasons s on s.id=sm.season_id "
            "join leagues l on l.id=s.league_id where sm.club_id=:c order by sm.joined_at desc limit :n"), p):
        ev.append({"kind": "league", "title": "League joined", "detail": f"{r.name}.", "at": r.joined_at,
                   "route": f"s25?s={r.id}", "player_id": None})
    for r in conn.execute(text(
            "select s.id, l.name, sr.created_at from season_rewards sr join seasons s on s.id=sr.season_id "
            "join leagues l on l.id=s.league_id where sr.club_id=:c and sr.kind='champion' "
            "order by sr.created_at desc limit :n"), p):
        ev.append({"kind": "trophy", "title": "Trophy earned", "detail": f"Champions of {r.name}.",
                   "at": r.created_at, "route": f"s38?s={r.id}", "player_id": None})
    return sorted(ev, key=lambda e: e["at"], reverse=True)[:limit]


def _recommendations(conn: Connection, club: UUID) -> list[dict[str, Any]]:
    c = {r.role: int(r.n) for r in conn.execute(text(
        "select role, count(*) as n from players where club_id=:c and status='owned' group by role"), {"c": club})}
    squad = sum(c.values())
    fast, spin, keep = c.get("Fast bowler", 0), c.get("Spinner", 0), c.get("Wicketkeeper", 0)
    veterans = int(conn.execute(text("select count(*) from players where club_id=:c and status='owned' "
                                     "and age >= 33"), {"c": club}).scalar_one())
    out: list[dict[str, Any]] = []

    def rec(key: str, title: str, reason: str, label: str, route: str) -> None:
        out.append({"key": key, "title": title, "reason": reason, "action_label": label, "route": route})

    if spin <= 1 and fast >= 3:
        rec("spin", "Add a spinner",
            f"Your current squad has {_plural(fast, 'fast bowler')} but only {_plural(spin, 'specialist spinner')}. "
            "Consider recruiting a middle-over spin bowler, useful on turning pitches.", "Find spinners", "market")
    if fast <= 1 and spin >= 3:
        rec("pace", "Add a fast bowler",
            f"Your squad has {_plural(spin, 'spinner')} but only {_plural(fast, 'fast bowler')}. "
            "Pace helps with the new ball and at the death.", "Find fast bowlers", "market")
    if keep <= 1:
        rec("keeper", "Sign a backup wicketkeeper",
            f"You have {_plural(keep, 'wicketkeeper')}. If they leave or retire, you cannot field a legal XI.",
            "Find keepers", "market")
    if squad <= MIN_ROSTER:
        rec("depth", "Add squad depth",
            f"You have {squad} players and need at least {MIN_ROSTER}. You cannot sell or release anyone until "
            "you add more.", "Browse market", "market")
    elif squad >= MAX_ROSTER - 1:
        rec("full", "Make room in the squad",
            f"You have {squad} of {MAX_ROSTER} places filled. Selling a reserve frees a spot and adds purse.",
            "Sell a player", "s12")
    if veterans >= 3:
        rec("succession", "Plan for the next generation",
            f"{veterans} of your players are 33 or older. Younger signings keep the side strong as they retire.",
            "Browse market", "market")
    return out[:3]


def desk(conn: Connection, club: UUID) -> dict[str, Any]:
    xi = _xi(conn, club)
    tactics = conn.execute(text("select 1 from club_tactics where club_id=:c"), {"c": club}).first() is not None
    nxt = _next_match(conn, club, xi, tactics)
    return {"badge": _badge(conn, club), "next_match": nxt, "last_result": _last_result(conn, club),
            "attention": _attention(conn, club, xi, nxt, tactics), "overview": _overview(conn, club),
            "activity": _activity(conn, club), "recommendations": _recommendations(conn, club),
            "quick_actions": QUICK_ACTIONS}
