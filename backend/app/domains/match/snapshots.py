"""Over-boundary snapshots of live-match state: a PURE, per-process optimisation.

A live poll used to replay the match from ball one. It now resumes from the newest cached state at an over
boundary and replays only the overs after it. The engines are untouched: a snapshot is just a private copy of
the engine's own state dict, taken after an over, and resuming feeds the remaining overs to the same engine.

Correctness never depends on this cache:
* A key covers EVERY input the state depends on: match id, engine version, over count, and a digest of the
  seed, the playoff flag, the toss choice and the exact accepted command for each earlier over. Any change
  is a different key, so a stale entry can never be used.
* A miss (cold process, eviction, another instance) means a full replay, which is always correct.
* It is bounded by entries and by bytes (LRU). It is not a queue, lock or source of truth.

Privacy: snapshots hold the seed-derived state and live only in this process's memory. They are never
returned to a client, logged or persisted. Keys carry a one-way digest, never the seed itself.

Deferred: a durable snapshot table (shared across instances, survives restarts) needs a migration."""
import hashlib
import json
import pickle
import threading
from collections import OrderedDict
from typing import Any

Key = tuple[str, str, int, str]  # (match id, engine version, overs replayed, input digest)


def chain_keys(mid: str, version: str, seed: str, playoff: bool, toss: str | None,
               steps: list[dict[str, Any]]) -> list[Key]:
    """Keys for the state after 0, 1, ..., len(steps) overs. The digest chains every earlier input."""
    h = hashlib.sha256(json.dumps([mid, version, seed, playoff, toss]).encode())
    keys: list[Key] = [(mid, version, 0, h.hexdigest())]
    for k, step in enumerate(steps, start=1):
        h.update(json.dumps(step, sort_keys=True, separators=(",", ":"), default=str).encode())
        keys.append((mid, version, k, h.copy().hexdigest()))
    return keys


class SnapshotCache:
    """Thread-safe LRU of pickled states. Each `get` returns a fresh copy, so callers may mutate it freely."""

    def __init__(self, max_entries: int, max_bytes: int) -> None:
        self._max_entries, self._max_bytes = max_entries, max_bytes
        self._lock = threading.Lock()
        self._d: OrderedDict[Key, bytes] = OrderedDict()
        self.nbytes = 0
        self.hits = 0
        self.misses = 0

    def __len__(self) -> int:
        return len(self._d)

    def get(self, key: Key) -> dict[str, Any] | None:
        with self._lock:
            blob = self._d.get(key)
            if blob is None:
                self.misses += 1
                return None
            self._d.move_to_end(key)
            self.hits += 1
        # Only bytes this process pickled itself from engine state are ever loaded; nothing external.
        state: dict[str, Any] = pickle.loads(blob)
        return state

    def put(self, key: Key, state: dict[str, Any]) -> None:
        blob = pickle.dumps(state, protocol=pickle.HIGHEST_PROTOCOL)
        if len(blob) > self._max_bytes:
            return
        with self._lock:
            old = self._d.pop(key, None)
            if old is not None:
                self.nbytes -= len(old)
            self._d[key] = blob
            self.nbytes += len(blob)
            while len(self._d) > self._max_entries or self.nbytes > self._max_bytes:
                _, gone = self._d.popitem(last=False)
                self.nbytes -= len(gone)

    def clear(self) -> None:
        with self._lock:
            self._d.clear()
            self.nbytes = 0


# The latest boundary of about 1,000 live matches per instance (a snapshot is about 23 KB), capped at 32 MiB.
CACHE = SnapshotCache(max_entries=1024, max_bytes=32 * 2**20)
