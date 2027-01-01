"""Open starter leagues, so a new player always has somewhere to join.
    python -m app.workers.seed_leagues [--count 50] [--dry-run]
Each league gets its own platform host club (its login cannot be used: no auth subject), is public, and
leaves every other seat open. Safe to re-run: a league whose name already exists is skipped. Nothing is
played or started here; a season only starts once real players fill it. Prints counts only."""
import argparse

from sqlalchemy import Connection, text

from app.config import settings
from app.db import make_engine, run_in_transaction
from app.domains.clubs.service import create_club
from app.domains.leagues.service import create_league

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
    create_league(conn, club["id"], name, "public", cap, freq, TZ, slot)
    return True


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=50)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    rows = plan(max(1, min(a.count, len(CITIES))))
    if a.dry_run:
        print(f"would_seed={len(rows)} first={rows[0][0]!r} last={rows[-1][0]!r}")
        return
    engine = make_engine(settings.database_url)
    made = 0
    for name, city, cap, freq, slot in rows:
        def one(c: Connection, r: tuple[str, str, int, int, int] = (name, city, cap, freq, slot)) -> bool:
            return seed_one(c, *r)
        made += int(run_in_transaction(engine, one))
    print(f"created={made} skipped={len(rows) - made}")


if __name__ == "__main__":
    main()
