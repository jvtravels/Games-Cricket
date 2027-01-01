"""Free-hosting mode (flag embedded_worker, default off): the API process runs the worker loop in a
background thread, because free Render has no background worker. The loop must do the same work as the
separate worker, survive a failing sweep, stop cleanly, and stay off unless the flag is set."""
import os
import socket
import subprocess
import sys
import threading
import time

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.workers import runner
from tests.api.test_auctions import _list
from tests.api.test_worker_process import _mgr


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def test_api_process_with_flag_settles_a_due_auction(client: TestClient, token, engine: Engine) -> None:  # type: ignore[no-untyped-def]
    s, b = _mgr(client, token), _mgr(client, token)
    aid = _list(client, engine, s, reserve=100)
    assert b.bid(aid, 150).status_code == 200
    with engine.begin() as c:
        c.execute(text("update auctions set original_end_at=now()-interval '1 second', "
                       "end_at=now()-interval '1 second' where id=:a"), {"a": aid})
        c.execute(text("delete from worker_heartbeats"))
    env = {**os.environ, "DATABASE_URL": os.environ["BOUNDARY_TEST_DATABASE_URL"], "ENVIRONMENT": "local",
           "EMBEDDED_WORKER": "true", "RENDER_EXTERNAL_URL": ""}
    proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(_free_port())],
                            env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    try:
        deadline = time.monotonic() + 40
        status = "open"
        while time.monotonic() < deadline and status == "open":
            time.sleep(1)
            with engine.begin() as c:
                status = c.execute(text("select status from auctions where id=:a"), {"a": aid}).scalar_one()
        assert status == "sold", status
        with engine.begin() as c:
            assert c.execute(text("select count(*) from worker_heartbeats where worker_id like 'embedded-%' "
                                  "and beat_at > now() - interval '30 seconds'")).scalar_one() == 1
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=15)
        except subprocess.TimeoutExpired:
            proc.kill()
            raise
    # uvicorn re-raises SIGTERM after a graceful shutdown, so check the shutdown finished rather than the code.
    err = proc.stderr.read().decode() if proc.stderr else ""
    assert "Application shutdown complete" in err, err[-2000:]
    assert "embedded worker pass failed" not in err, err[-2000:]


def test_flag_off_starts_no_background_thread(client: TestClient) -> None:
    with client:
        assert client.get("/health/live").status_code == 200
        assert not [t for t in threading.enumerate() if t.name.startswith("embedded-")]


def test_a_failing_sweep_does_not_stop_the_embedded_loop(engine: Engine, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    calls = {"n": 0}

    def boom(_engine: Engine) -> None:
        calls["n"] += 1
        raise RuntimeError("simulated failure")

    monkeypatch.setattr(runner, "settle_due", boom)
    monkeypatch.setattr(runner, "SWEEP_EVERY", 0.0)
    monkeypatch.setattr(runner, "RETRY_AFTER", 0.05)
    monkeypatch.setattr(runner, "IDLE_PAUSE", 0.05)  # sweeps are isolated now, so the pass itself succeeds
    stop = threading.Event()
    t = threading.Thread(target=runner.run, args=(engine, "embedded-test", stop), kwargs={"tolerant": True},
                         daemon=True)
    t.start()
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline and calls["n"] < 3:
        time.sleep(0.05)
    stop.set()
    t.join(timeout=15)
    assert calls["n"] >= 3  # it kept trying after the first failure
    assert not t.is_alive()  # and stopped when asked


def test_keep_awake_pings_the_public_health_url() -> None:
    seen: list[str] = []
    stop = threading.Event()

    def get(url: str) -> None:
        seen.append(url)
        if len(seen) >= 2:
            stop.set()
        raise OSError("network down")  # a failed ping is ignored; the next one still happens

    runner.keep_awake("https://api.example.invalid/", stop, every=0.01, get=get)
    assert seen == ["https://api.example.invalid/health/live"] * 2
