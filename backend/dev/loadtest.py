"""LOCAL ONLY: a small load test against a real uvicorn on 127.0.0.1 and a THROWAWAY local PostgreSQL.

  LOADTEST_DATABASE_URL=postgresql+psycopg://postgres@/bt_load?host=/tmp/... python -m dev.loadtest

What it does: runs migrations, seeds N clubs through the real API (default 200), lists auctions, then drives
the main read endpoints and a bid with a thread pool over HTTP (httpx). Per phase it reports p50/p95 latency,
SQL statements per request, rows written per request (INSERT/UPDATE/DELETE statements with rowcount > 0,
counted in process on the API's engine; WITH statements are not classified) and WAL bytes per request (pg_current_wal_lsn before and after).
It also times a live-match state rebuild at a late over with a cold cache (full replay) and a warm one.

Tokens are signed by an in-memory throwaway key (never a real issuer). It never prints tokens, seeds or bids.
Numbers are from ONE laptop and one process: they are a relative before/after signal, not a capacity claim."""
import argparse
import os
import statistics
import sys
import threading
import time
import uuid
from collections import Counter
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import httpx
import jwt
import uvicorn
from alembic.config import Config
from cryptography.hazmat.primitives.asymmetric import rsa
from sqlalchemy import Engine, event, text

from alembic import command
from app.db import make_engine
from app.main import create_app
from app.security import Verifier

ISS, AUD = "https://loadtest.invalid/auth", "authenticated"
_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


class _Resolver:
    def signing_key(self, token: str) -> Any:
        return _KEY.public_key()


def _token() -> str:
    return jwt.encode({"sub": f"load-{uuid.uuid4().hex}", "iss": ISS, "aud": AUD, "exp": int(time.time()) + 7200},
                      _KEY, algorithm="RS256")


class WriteCounter:
    def __init__(self, engine: Engine) -> None:
        self.statements = self.writes = 0
        self._lock = threading.Lock()
        event.listen(engine, "after_cursor_execute", self._on)

    def _on(self, conn: Any, cursor: Any, statement: str, params: Any, context: Any, executemany: bool) -> None:
        head = statement.lstrip().split(None, 1)[0].lower() if statement.strip() else ""
        with self._lock:
            self.statements += 1
            # A WITH statement cannot be classified from its text (the account lookup is one, and writes only on
            # first sight), so it is not counted here; WAL bytes per request are the ground truth for writes.
            if head in ("insert", "update", "delete") and (cursor.rowcount or 0) > 0:
                self.writes += 1

    def snap(self) -> tuple[int, int]:
        with self._lock:
            return self.statements, self.writes


def _wal(engine: Engine) -> int:
    with engine.connect() as c:
        return int(c.execute(text("select pg_current_wal_lsn() - '0/0'::pg_lsn")).scalar_one())


def _serve(app: Any, port: int) -> uvicorn.Server:
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning", access_log=False))
    threading.Thread(target=server.run, daemon=True).start()
    for _ in range(200):
        if server.started:
            return server
        time.sleep(0.05)
    sys.exit("uvicorn did not start")


def _phase(name: str, calls: list[Callable[[], httpx.Response]], engine: Engine, wc: WriteCounter,
           conc: int) -> dict[str, Any]:
    s0, w0, wal0 = *wc.snap(), _wal(engine)
    lat: list[float] = []
    codes: Counter[int] = Counter()
    lock = threading.Lock()

    def run(fn: Callable[[], httpx.Response]) -> None:
        t = time.perf_counter()
        r = fn()
        dt = (time.perf_counter() - t) * 1000
        with lock:
            lat.append(dt)
            codes[r.status_code] += 1

    t0 = time.perf_counter()
    with ThreadPoolExecutor(conc) as ex:
        list(ex.map(run, calls))
    wall = time.perf_counter() - t0
    s1, w1, wal1 = *wc.snap(), _wal(engine)
    n = len(calls)
    lat.sort()
    return {"phase": name, "n": n, "rps": round(n / wall, 1), "p50_ms": round(statistics.median(lat), 1),
            "p95_ms": round(lat[max(0, int(0.95 * n) - 1)], 1), "stmts_per_req": round((s1 - s0) / n, 2),
            "writes_per_req": round((w1 - w0) / n, 2), "wal_bytes_per_req": round((wal1 - wal0) / n),
            "codes": dict(codes)}


def _live_bench(reps: int) -> dict[str, Any]:
    from app.domains.match import live
    from app.engine.v3 import engine as e
    t = lambda p, s: {"id": p, "name": p, "players": e.squad(p, s)}
    h, a = t("A", 5), t("B", 6)
    for x in (h, a):
        x["xi"], x["bench"] = e.default_lineup(x["players"])
    origin = {"home": h, "away": a, "plans": [{"bat": "adaptive", "bowl": "adaptive", "impact": "manual"}] * 2}
    s = live._build(origin, "bench", "bench-seed", False, None, "v3")
    steps: list[dict[str, Any]] = []
    while s["phase"] == "live" and len(steps) < 35:
        steps.append({})
        live._apply(s, {}, "v3")
    k = len(steps)

    def cold() -> None:
        st = live._build(origin, "bench", "bench-seed", False, None, "v3")
        for x in steps:
            live._apply(st, x, "v3")

    def timed(fn: Callable[[], Any]) -> float:
        xs = []
        for _ in range(reps):
            t0 = time.perf_counter()
            fn()
            xs.append((time.perf_counter() - t0) * 1000)
        return round(statistics.median(xs), 2)

    out: dict[str, Any] = {"over": k, "full_replay_ms": timed(cold)}
    if hasattr(live, "rebuild"):
        from app.domains.match.snapshots import SnapshotCache
        cache = SnapshotCache(max_entries=64, max_bytes=64 * 2**20)
        live.rebuild(origin, "bench", "bench-seed", False, None, "v3", steps[:-1], cache=cache)
        out["resume_prev_over_ms"] = timed(
            lambda: live.rebuild(origin, "bench", "bench-seed", False, None, "v3", steps, cache=cache))
        out["snapshot_bytes"] = cache.nbytes // max(1, len(cache))
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--clubs", type=int, default=200)
    ap.add_argument("--reads", type=int, default=1000, help="requests per read endpoint")
    ap.add_argument("--concurrency", type=int, default=16)
    ap.add_argument("--port", type=int, default=8765)
    a = ap.parse_args()
    url = os.environ.get("LOADTEST_DATABASE_URL")
    if not url or "localhost" not in url and "host=/" not in url:
        sys.exit("set LOADTEST_DATABASE_URL to a throwaway LOCAL database")
    os.environ["BOUNDARY_MIGRATION_URL"] = url
    command.upgrade(Config("alembic.ini"), "head")
    engine = make_engine(url)  # the production engine settings (default pool), unchanged
    app = create_app(engine, Verifier(_Resolver(), ISS, AUD))  # type: ignore[arg-type]
    server = _serve(app, a.port)
    base = f"http://127.0.0.1:{a.port}"
    http = httpx.Client(base_url=base, timeout=30, limits=httpx.Limits(max_connections=a.concurrency * 2))
    H = lambda t, k=None: {"Authorization": f"Bearer {t}"} | ({"Idempotency-Key": k} if k else {})

    toks = [_token() for _ in range(a.clubs)]
    t0 = time.perf_counter()
    with ThreadPoolExecutor(a.concurrency) as ex:
        made = list(ex.map(lambda t: http.post("/v1/clubs", headers=H(t, uuid.uuid4().hex),
                                               json={"name": f"Club {uuid.uuid4().int % 10**12:012d}",
                                                     "city": "Pune"}).status_code, toks))
    print(f"seeded clubs: {Counter(made)} in {time.perf_counter() - t0:.1f}s")
    sellers, bidders = toks[: a.clubs // 2], toks[a.clubs // 2:]
    with engine.begin() as c:
        c.execute(text("update players set starter_lock_until=null"))
    auctions: list[str] = []
    for t in sellers:
        pid = http.get("/v1/club/roster", headers=H(t)).json()["players"][-1]["id"]
        r = http.post("/v1/market/auctions", headers=H(t, uuid.uuid4().hex),
                      json={"player_id": pid, "reserve_lakh": 100, "duration_hours": 24})
        if r.status_code == 201:
            auctions.append(r.json()["id"])
    print(f"auctions listed: {len(auctions)}")

    wc = WriteCounter(engine)
    rows = []
    reads = ["/v1/me", "/v1/me/bids", "/v1/inbox", "/v1/me/calendar", "/v1/market/auctions", "/v1/club/roster"]
    def get(path: str, t: str) -> Callable[[], httpx.Response]:
        return lambda: http.get(path, headers=H(t))

    for path in reads:
        calls = [get(path, toks[i % len(toks)]) for i in range(a.reads)]
        rows.append(_phase(f"GET {path}", calls, engine, wc, a.concurrency))
    calls = [get(f"/v1/market/auctions/{auctions[i % len(auctions)]}", toks[i % len(toks)]) for i in range(a.reads)]
    rows.append(_phase("GET /v1/market/auctions/{id}", calls, engine, wc, a.concurrency))
    for r in range(4):  # one bidder per auction per round, rising maxima; rounds keep bidders distinct
        calls = [lambda j=j, r=r: http.post(f"/v1/market/auctions/{auctions[j]}/bids",
                                            headers=H(bidders[(j + 7 * r) % len(bidders)], uuid.uuid4().hex),
                                            json={"max_lakh": 150 + 60 * r}) for j in range(len(auctions))]
        rows.append(_phase(f"POST bid (round {r + 1})", calls, engine, wc, a.concurrency))
    print("\n| phase | n | rps | p50 ms | p95 ms | stmts/req | writes/req | WAL B/req | codes |")
    print("|---|---|---|---|---|---|---|---|---|")
    for x in rows:
        print(f"| {x['phase']} | {x['n']} | {x['rps']} | {x['p50_ms']} | {x['p95_ms']} | {x['stmts_per_req']} | "
              f"{x['writes_per_req']} | {x['wal_bytes_per_req']} | {x['codes']} |")
    print(f"\nlive rebuild (v3, in process): {_live_bench(20)}")
    server.should_exit = True
    http.close()


if __name__ == "__main__":
    main()
