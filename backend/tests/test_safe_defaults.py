"""Fail closed: with no ENVIRONMENT the API assumes production and refuses to start without JWKS/issuer."""
import os
import subprocess
import sys
from pathlib import Path

import pytest

from app.config import Settings

BACKEND = Path(__file__).resolve().parents[1]
UNSET = ("ENVIRONMENT", "JWKS_URL", "JWT_ISSUER")


def _env(**extra: str) -> dict[str, str]:
    env = {k: v for k, v in os.environ.items() if k not in UNSET}
    env["PYTHONPATH"] = str(BACKEND)
    env.update(extra)
    return env


def test_environment_defaults_to_production(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    assert Settings(_env_file=None).environment == "production"  # type: ignore[call-arg]


def test_missing_environment_and_jwks_refuses_to_start(tmp_path: Path) -> None:
    # cwd=tmp_path so no stray .env file can supply the values
    r = subprocess.run([sys.executable, "-c", "import app.main"], check=False, cwd=tmp_path, env=_env(),
                       capture_output=True, text=True, timeout=60)
    assert r.returncode != 0
    assert "JWKS_URL and JWT_ISSUER are required" in r.stderr


def test_explicit_local_environment_starts_without_jwks(tmp_path: Path) -> None:
    r = subprocess.run([sys.executable, "-c", "import app.main"], check=False, cwd=tmp_path, env=_env(ENVIRONMENT="local"),
                       capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr[-500:]


def test_staging_without_jwks_refuses_to_start(tmp_path: Path) -> None:
    r = subprocess.run([sys.executable, "-c", "import app.main"], check=False, cwd=tmp_path,
                       env=_env(ENVIRONMENT="staging"), capture_output=True, text=True, timeout=60)
    assert r.returncode != 0
    assert "JWKS_URL and JWT_ISSUER are required" in r.stderr
