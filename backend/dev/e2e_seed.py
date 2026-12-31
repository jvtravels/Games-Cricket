"""LOCAL/CI ONLY: seed two clubs and two peer auctions for the browser e2e suite.

  DATABASE_URL=... API_URL=http://127.0.0.1:8000 python -m dev.e2e_seed out.json

Refuses to run outside ENVIRONMENT=local|test. Uses the dev token signer, never real accounts."""
import json
import os
import sys
import uuid

import httpx
from sqlalchemy import text

from app.config import settings
from app.db import make_engine
from dev.devkeys import make_token


def main() -> None:
    if settings.environment not in ("local", "test"):
        sys.exit("dev.e2e_seed refuses to run outside ENVIRONMENT=local|test")
    out = sys.argv[1] if len(sys.argv) > 1 else "e2e-seed.json"
    h = httpx.Client(base_url=os.environ.get("API_URL", "http://127.0.0.1:8000") + "/v1", timeout=30)

    def call(tok: str, method: str, path: str, **kw: object) -> httpx.Response:
        return h.request(method, path, headers={"Authorization": f"Bearer {tok}", "Idempotency-Key": uuid.uuid4().hex}, **kw)  # type: ignore[arg-type]

    run = uuid.uuid4().hex[:6]
    alice, bob = make_token(f"e2e-alice-{run}"), make_token(f"e2e-bob-{run}")
    for tok, name in ((alice, f"E2E Alice {run}"), (bob, f"E2E Bob {run}")):
        r = call(tok, "POST", "/clubs", json={"name": name, "city": "Pune"})
        assert r.status_code == 201, r.text
    eng = make_engine(os.environ["DATABASE_URL"])
    with eng.begin() as c:
        c.execute(text("update players set starter_lock_until=null where club_id in "
                       "(select id from clubs where name like :n)"), {"n": f"E2E % {run}"})
    roster = call(bob, "GET", "/club/roster").json()["players"]
    ids: list[str] = []
    for pl, extra in ((roster[-1], {}), (roster[-2], {"buy_now_lakh": 140})):
        r = call(bob, "POST", "/market/auctions",
                 json={"player_id": pl["id"], "reserve_lakh": 100, "duration_hours": 2, **extra})
        assert r.status_code == 201, r.text
        ids.append(r.json()["id"])
    with open(out, "w") as f:
        json.dump({"alice_token": alice, "alice_club": f"E2E Alice {run}", "bid_auction": ids[0], "buy_auction": ids[1]}, f)
    print("seeded", run)


if __name__ == "__main__":
    main()
