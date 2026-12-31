"""Engine versions. A match records its version at start and always replays with that same engine."""
from types import ModuleType

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.engine.v3 import engine as _v3
from app.engine.v4 import engine as _v4

ENGINES: dict[str, ModuleType] = {"v3": _v3, "v4": _v4}


def engine_for(version: str) -> ModuleType:
    return ENGINES[version]


def new_match_version(conn: Connection) -> str:
    """v4 only for matches that START while the engine_v4 flag is on (default off). In-flight matches keep theirs."""
    on = conn.execute(text("select coalesce((select enabled from feature_flags where name='engine_v4'), false)"))
    return "v4" if on.scalar_one() else "v3"
