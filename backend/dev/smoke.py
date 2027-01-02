"""LOCAL DEVELOPMENT ONLY: end-to-end smoke test against a RUNNING server (and worker).

  python -m dev.smoke [--base http://127.0.0.1:8000]

Creates 4 clubs, a league, fills it, starts the season, fast-forwards to the end and prints the
standings, bracket, champion and wallet. Exits non-zero on the first failed expectation."""
import argparse
import sys
import time
import uuid

import httpx

from dev.devkeys import make_token


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8000")
    base = ap.parse_args().base
    run = uuid.uuid4().hex[:6]
    h = httpx.Client(base_url=base + "/v1", timeout=30)

    def call(tok: str, method: str, path: str, **kw: object) -> httpx.Response:
        return h.request(method, path, headers={"Authorization": f"Bearer {tok}",
                                                "Idempotency-Key": uuid.uuid4().hex}, **kw)  # type: ignore[arg-type]

    def need(r: httpx.Response, code: int = 200) -> dict | list:  # type: ignore[type-arg]
        if r.status_code != code:
            sys.exit(f"FAIL {r.request.method} {r.request.url.path} -> {r.status_code} {r.text}")
        return r.json()  # type: ignore[no-any-return]

    toks = [make_token(f"smoke-{run}-{i}") for i in range(4)]
    clubs = []
    for i, t in enumerate(toks):
        c = need(call(t, "POST", "/clubs", json={"name": f"Smoke {run} {i}", "city": "Pune"}), 201)
        clubs.append(c["id"])  # type: ignore[call-overload]
    print("clubs:", len(clubs), "| roster:", len(need(call(toks[0], "GET", "/club/roster"))["players"]),  # type: ignore[call-overload]
          "| wallet:", need(call(toks[0], "GET", "/wallet")))
    s = need(call(toks[0], "POST", "/leagues", json={"name": f"Smoke Cup {run}", "visibility": "public",
                                                       "capacity": 4, "timezone": "Asia/Kolkata",
                                                       "start_minute": 1200}), 201)
    sid = s["id"]  # type: ignore[call-overload]
    for t in toks[1:]:
        need(call(t, "POST", f"/seasons/{sid}/join"))
    print("season full, starts_at:", need(call(toks[0], "GET", f"/seasons/{sid}"))["starts_at"])  # type: ignore[call-overload]
    r = call(toks[0], "POST", f"/dev/seasons/{sid}/fast-forward")  # dev: skip the 10-minute start delay
    res = need(r)
    print("played:", res)
    print("standings:")
    for q in need(call(toks[0], "GET", f"/seasons/{sid}/standings")):  # type: ignore[attr-defined]
        print(f"  {q['rank']}. {q['name']:<22} P{q['played']} W{q['wins']} L{q['losses']} "
              f"T{q['ties']} NC{q['no_contests']} pts {q['points']} nrr {q['nrr']:+.3f}")
    print("final:", [(b["stage"], b["status"]) for b in need(call(toks[0], "GET", f"/seasons/{sid}/bracket"))])  # type: ignore[attr-defined]
    for i, t in enumerate(toks):
        w = need(call(t, "GET", "/wallet"))
        print(f"club {i} purse available (lakh): {w['purse_available']}")  # type: ignore[call-overload]
    print("SMOKE OK", round(time.time()), run)


if __name__ == "__main__":
    main()
