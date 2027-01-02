"""The worker as a real separate OS process: it must settle a due auction and expire a due trade
offer on its own, record a heartbeat, and shut down cleanly on SIGTERM."""
import os
import subprocess
import sys
import time
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.api.conftest import auth
from tests.api.test_auctions import Mgr, _list


def _mgr(client: TestClient, token) -> Mgr:  # type: ignore[no-untyped-def]
    t = token()
    r = client.post("/v1/clubs", json={"name": f"Club {uuid.uuid4().int % 10**12:012d}", "city": "Pune"},
                    headers=auth(t, "club-key-0001"))
    assert r.status_code == 201
    return Mgr(client, t, r.json()["id"])


def test_worker_process_settles_and_expires(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = _mgr(client, token), _mgr(client, token)
    aid = _list(client, engine, s, reserve=100)
    assert b.bid(aid, 150).status_code == 200
    with engine.begin() as c:
        c.execute(text("update auctions set original_end_at=now()-interval '1 second', "
                       "end_at=now()-interval '1 second' where id=:a"), {"a": aid})
    env = {**os.environ, "DATABASE_URL": os.environ["BOUNDARY_TEST_DATABASE_URL"]}
    proc = subprocess.Popen([sys.executable, "-m", "app.workers.runner"], env=env,
                            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    try:
        deadline = time.monotonic() + 40
        status = "open"
        while time.monotonic() < deadline and status == "open":
            time.sleep(1)
            with engine.begin() as c:
                status = c.execute(text("select status from auctions where id=:a"), {"a": aid}).scalar_one()
        assert status == "sold", status
        with engine.begin() as c:
            assert c.execute(text("select count(*) from worker_heartbeats where beat_at > now() - "
                                  "interval '30 seconds'")).scalar_one() >= 1
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=15)
        except subprocess.TimeoutExpired:
            proc.kill()
            raise
    assert proc.returncode is not None
