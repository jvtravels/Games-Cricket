"""Worker failure isolation (docs/quality plan, phase 1): one bad item or sweep must never stop the rest."""
import logging

import pytest

from app.workers import sweep


class Clock:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


@pytest.fixture(autouse=True)
def _fresh() -> None:
    sweep.reset()


def boom() -> int:
    raise ValueError("secret max bid 900")


def test_failing_item_is_skipped_and_the_next_item_runs() -> None:
    clock = Clock()
    out = [sweep.item("t", i, (boom if i == 1 else (lambda i=i: i * 10)), clock=clock) for i in (1, 2, 3)]
    assert out == [None, 20, 30]


def test_failing_item_backs_off_then_is_retried() -> None:
    clock, calls = Clock(), []

    def flaky() -> str:
        calls.append(clock.t)
        if len(calls) < 3:
            raise RuntimeError
        return "ok"

    assert sweep.item("t", "a", flaky, clock=clock) is None
    assert sweep.item("t", "a", flaky, clock=clock) is None  # inside backoff: not called again
    assert len(calls) == 1
    clock.t += sweep.BACKOFF_BASE_S
    assert sweep.item("t", "a", flaky, clock=clock) is None
    clock.t += sweep.BACKOFF_BASE_S  # second failure doubled the wait
    assert sweep.item("t", "a", flaky, clock=clock) is None and len(calls) == 2
    clock.t += sweep.BACKOFF_BASE_S
    assert sweep.item("t", "a", flaky, clock=clock) == "ok"
    assert sweep.failures() == {}  # success clears the record


def test_backoff_is_capped() -> None:
    clock = Clock()
    for _ in range(30):
        sweep.item("t", "x", boom, clock=clock)
        clock.t += sweep.BACKOFF_CAP_S
    calls = []
    clock.t += sweep.BACKOFF_CAP_S
    sweep.item("t", "x", lambda: calls.append(1), clock=clock)
    assert calls == [1]


def test_keys_are_per_kind() -> None:
    clock = Clock()
    sweep.item("settle", "1", boom, clock=clock)
    assert sweep.item("expire", "1", lambda: "ran", clock=clock) == "ran"


def test_sweep_failure_returns_default() -> None:
    assert sweep.run("settle_due", boom, 7) == 7
    assert sweep.run("ok", lambda: 3, 0) == 3


def test_logs_name_id_and_error_type_but_never_the_message(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.ERROR, logger="boundary.worker")
    sweep.item("auction.settle", "abc", boom, clock=Clock())
    sweep.run("settle_due", boom, None)
    text = caplog.text
    assert "auction.settle" in text and "abc" in text and "ValueError" in text and "settle_due" in text
    assert "900" not in text and "secret" not in text


def test_interrupts_are_not_swallowed() -> None:
    def stop() -> None:
        raise KeyboardInterrupt

    with pytest.raises(KeyboardInterrupt):
        sweep.item("t", "k", stop, clock=Clock())
    with pytest.raises(KeyboardInterrupt):
        sweep.run("s", stop, None)


def test_memory_is_bounded() -> None:
    clock = Clock()
    for i in range(sweep.MAX_TRACKED + 50):
        sweep.item("t", i, boom, clock=clock)
    assert len(sweep.failures()) <= sweep.MAX_TRACKED
