import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import create_app


def _client(origins: str, mp: pytest.MonkeyPatch) -> TestClient:
    mp.setattr(settings, "cors_origins", origins)
    return TestClient(create_app())


def test_allowed_origin_preflight(monkeypatch: pytest.MonkeyPatch) -> None:
    c = _client("https://staging.boundary-web.pages.dev", monkeypatch)
    r = c.options("/v1/me", headers={
        "Origin": "https://staging.boundary-web.pages.dev",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization,idempotency-key"})
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == "https://staging.boundary-web.pages.dev"
    assert "idempotency-key" in r.headers["access-control-allow-headers"].lower()


def test_unknown_origin_gets_no_cors_header(monkeypatch: pytest.MonkeyPatch) -> None:
    c = _client("https://staging.boundary-web.pages.dev", monkeypatch)
    r = c.options("/v1/me", headers={"Origin": "https://evil.example",
                                     "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in r.headers


def test_no_origins_configured_means_no_cors(monkeypatch: pytest.MonkeyPatch) -> None:
    c = _client("", monkeypatch)
    r = c.get("/health", headers={"Origin": "https://staging.boundary-web.pages.dev"})
    assert "access-control-allow-origin" not in r.headers
