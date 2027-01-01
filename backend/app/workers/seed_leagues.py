"""Open starter leagues, so a new player always has somewhere to join.
    python -m app.workers.seed_leagues [--count 50] [--pool 200] [--prefill] [--dry-run]
Each league gets its own platform host club (its login cannot be used: no auth subject), is public, and
leaves every other seat open. Safe to re-run: a league whose name already exists is skipped. Nothing is
played or started here; a season only starts once real players fill it. Prints counts only."""
import argparse

from sqlalchemy import Connection, text

from app.config import settings
from app.db import make_engine, run_in_transaction
from app.domains.clubs.service import create_club
from app.domains.leagues.service import create_league, fill_hosts

CITIES = (
    "Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Pune", "Ahmedabad", "Jaipur", "Lucknow",
    "Chandigarh", "Kochi", "Indore", "Bhopal", "Nagpur", "Surat", "Vadodara", "Patna", "Ranchi", "Guwahati",
    "Goa", "Mysuru", "Coimbatore", "Madurai", "Visakhapatnam", "Vijayawada", "Bhubaneswar", "Raipur", "Dehradun", "Shimla",
    "Amritsar", "Ludhiana", "Jodhpur", "Udaipur", "Kanpur", "Varanasi", "Agra", "Meerut", "Nashik", "Thane",
    "Rajkot", "Gurugram", "Noida", "Srinagar", "Jammu", "Thiruvananthapuram", "Mangaluru", "Tirupati", "Warangal", "Jamshedpur",
)  # same spellings as the app's city list

CAPACITIES = (10, 8, 6, 10, 4)
FREQUENCIES = (1, 2, 3)
EVENING_SLOTS = (1080, 1110, 1140, 1170, 1200, 1230, 1260)  # 18:00 to 21:00, 30-minute steps
TZ = "Asia/Kolkata"


def plan(count: int) -> list[tuple[str, str, int, int, int]]:
    """(league name, city, capacity, frequency, start minute): deterministic, so re-runs line up."""
    out = []
    for i in range(count):
        city = CITIES[i % len(CITIES)]
        out.append((f"{city} Open League", city, CAPACITIES[i % len(CAPACITIES)], FREQUENCIES[i % len(FREQUENCIES)],
                    EVENING_SLOTS[i % len(EVENING_SLOTS)]))
    return out


def seed_one(conn: Connection, name: str, city: str, cap: int, freq: int, slot: int) -> bool:
    if conn.execute(text("select 1 from leagues where name=:n"), {"n": name}).first():
        return False
    acct = conn.execute(text("insert into accounts (status) values ('onboarding') returning id")).scalar_one()
    club = create_club(conn, acct, f"{city} Hosts", city)
    conn.execute(text("update clubs set is_platform=true where id=:c"), {"c": club["id"]})
    v = create_league(conn, club["id"], name, "public", cap, freq, TZ, slot)
    conn.execute(text("update seasons set has_platform=true where id=:s"), {"s": v["id"]})
    return True


# Neutral invented nouns, so no host club reads like a real franchise.
POOL_WORDS = ("Kestrels", "Lanterns", "Monsoons", "Anvils", "Harriers", "Comets")


def pool_names(total: int) -> list[tuple[str, str]]:
    """(club name, city) for the host pool, deterministic: city by city, one noun per round."""
    out: list[tuple[str, str]] = []
    for word in POOL_WORDS:
        for city in CITIES:
            out.append((f"{city} {word}", city))
    return out[:total]


def seed_pool_club(conn: Connection, name: str, city: str) -> bool:
    if conn.execute(text("select 1 from clubs where lower(name)=lower(:n)"), {"n": name}).first():
        return False
    acct = conn.execute(text("insert into accounts (status) values ('onboarding') returning id")).scalar_one()
    club = create_club(conn, acct, name, city)
    conn.execute(text("update clubs set is_platform=true where id=:c"), {"c": club["id"]})
    return True


def prefill(conn: Connection) -> int:
    """Seat hosts in each open hosted league with no real manager yet, up to half its size. Returns seats added."""
    added = 0
    for r in conn.execute(text(
            "select s.id, s.capacity from seasons s join leagues l on l.id=s.league_id where s.status='recruiting' "
            "and l.visibility='public' and s.has_platform and not exists (select 1 from season_members m "
            "join clubs c on c.id=m.club_id where m.season_id=s.id and not c.is_platform) order by s.id")).all():
        added += fill_hosts(conn, r.id, max(2, r.capacity // 2))
    return added


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=50)
    ap.add_argument("--pool", type=int, default=0)
    ap.add_argument("--prefill", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    rows = plan(max(1, min(a.count, len(CITIES))))
    if a.dry_run:
        print(f"would_seed={len(rows)} first={rows[0][0]!r} last={rows[-1][0]!r} pool={len(pool_names(a.pool))}")
        return
    engine = make_engine(settings.database_url)
    made = 0
    for name, city, cap, freq, slot in rows:
        def one(c: Connection, r: tuple[str, str, int, int, int] = (name, city, cap, freq, slot)) -> bool:
            return seed_one(c, *r)
        made += int(run_in_transaction(engine, one))
    print(f"created={made} skipped={len(rows) - made}")
    if a.pool:
        pm = 0
        for pname, pcity in pool_names(a.pool):
            def mk(c: Connection, n: str = pname, ct: str = pcity) -> bool:
                return seed_pool_club(c, n, ct)
            pm += int(run_in_transaction(engine, mk))
        print(f"pool_created={pm}")
    if a.prefill:
        print(f"prefill_seats={run_in_transaction(engine, prefill)}")


if __name__ == "__main__":
    main()
