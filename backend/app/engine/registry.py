"""Engine versions. A match records its version at start and always replays with that same engine."""
from types import ModuleType

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.engine.v3 import engine as _v3
from app.engine.v4 import engine as _v4
from app.engine.v5 import engine as _v5
from app.engine.v6 import engine as _v6
from app.engine.v7 import engine as _v7
from app.engine.v8 import engine as _v8
from app.engine.v9 import engine as _v9

ENGINES: dict[str, ModuleType] = {"v3": _v3, "v4": _v4, "v5": _v5, "v6": _v6, "v7": _v7, "v8": _v8, "v9": _v9}
# Engines with the v8 features (Super Over picks, Impact off per league, captains, part-timers).
V8_FEATURES = ("v8", "v9")


def engine_for(version: str) -> ModuleType:
    return ENGINES[version]


def _flag(conn: Connection, name: str) -> bool:
    return bool(conn.execute(text("select coalesce((select enabled from feature_flags where name=:n), false)"),
                             {"n": name}).scalar_one())


def new_match_version(conn: Connection) -> str:
    """Newest enabled engine for matches that START now (all flags default off). In-flight matches keep theirs."""
    if _flag(conn, "engine_v9"):
        return "v9"
    if _flag(conn, "engine_v8"):
        return "v8"
    if _flag(conn, "engine_v7"):
        return "v7"
    if _flag(conn, "engine_v6"):
        return "v6"
    if _flag(conn, "engine_v5"):
        return "v5"
    return "v4" if _flag(conn, "engine_v4") else "v3"
