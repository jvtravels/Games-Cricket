import time
import uuid
from collections.abc import Callable
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.main import create_app
from app.security import Verifier

ISS, AUD = "https://test.invalid/auth/v1", "authenticated"


class _Resolver:
    """TEST-ONLY signed issuer. Production uses JwksResolver; this is never wired at runtime."""

    def __init__(self) -> None:
        self.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

    def signing_key(self, token: str) -> Any:
        return self.key.public_key()


@pytest.fixture(scope="session")
def resolver() -> _Resolver:
    return _Resolver()


@pytest.fixture
def client(engine: Engine, resolver: _Resolver) -> TestClient:
    return TestClient(create_app(engine, Verifier(resolver, ISS, AUD)))


@pytest.fixture
def token(resolver: _Resolver) -> Callable[..., str]:
    def make(sub: str | None = None, **over: Any) -> str:
        claims: dict[str, Any] = {"sub": sub or uuid.uuid4().hex, "iss": ISS, "aud": AUD,
                                  "exp": int(time.time()) + 600}
        claims.update(over)
        return jwt.encode({k: v for k, v in claims.items() if v is not None}, resolver.key,
                          algorithm="RS256")
    return make


def auth(tok: str, key: str | None = None) -> dict[str, str]:
    h = {"Authorization": f"Bearer {tok}"}
    if key:
        h["Idempotency-Key"] = key
    return h
