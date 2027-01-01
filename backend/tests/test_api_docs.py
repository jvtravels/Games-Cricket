"""The interactive API docs list every route, so they are public only where no real players are."""
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import create_app
from app.security import Verifier


@pytest.mark.parametrize("env", ["local", "staging"])
def test_docs_are_served_in_local_and_staging(env: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "environment", env)
    c = TestClient(create_app(verifier=Verifier(None, "iss", "aud")))  # type: ignore[arg-type]
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert c.get(path).status_code == 200, path


@pytest.mark.parametrize("env", ["production", "prod", ""])
def test_docs_are_hidden_everywhere_else(env: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "environment", env)
    app = create_app(verifier=Verifier(None, "iss", "aud"))  # type: ignore[arg-type]
    c = TestClient(app)
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert c.get(path).status_code == 404, path
    assert c.get("/health/live").status_code == 200
    assert "/v1/me" in app.openapi()["paths"]  # the contract export (scripts/export_openapi.py) still works
