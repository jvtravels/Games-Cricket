"""Guards against two sessions or branches adding the same migration number (two Alembic heads)."""
import re
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

ROOT = Path(__file__).resolve().parents[2]


def _script() -> ScriptDirectory:
    cfg = Config(str(ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(ROOT / "alembic"))
    return ScriptDirectory.from_config(cfg)


def test_single_head() -> None:
    heads = _script().get_heads()
    assert len(heads) == 1, f"Two or more migration heads {heads}: renumber the newer migration after the current head."


def test_revision_numbers_are_unique_and_match_file_names() -> None:
    seen: dict[str, str] = {}
    for f in sorted((ROOT / "alembic" / "versions").glob("[0-9]*.py")):
        m = re.search(r'^revision\s*=\s*"([^"]+)"', f.read_text(), re.MULTILINE)
        assert m, f"{f.name} has no revision"
        assert f.name.startswith(m.group(1)), f"{f.name}: file prefix must match revision {m.group(1)}"
        assert m.group(1) not in seen, f"Revision {m.group(1)} used by {seen[m.group(1)]} and {f.name}"
        seen[m.group(1)] = f.name
