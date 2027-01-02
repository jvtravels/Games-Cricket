"""JWT edge cases beyond test_v1: algorithm confusion, missing claims, nbf, header shapes."""
import base64
import json
import time
import uuid
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from fastapi.testclient import TestClient

from tests.api.conftest import AUD, ISS, _Resolver, auth


def _b64(d: dict[str, Any]) -> str:
    return base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b"=").decode()


def _claims(**over: Any) -> dict[str, Any]:
    c: dict[str, Any] = {"sub": uuid.uuid4().hex, "iss": ISS, "aud": AUD, "exp": int(time.time()) + 600}
    c.update(over)
    return c


def _denied(r: Any) -> None:
    assert r.status_code == 401
    assert r.json()["code"] == "UNAUTHENTICATED" and "correlation_id" in r.json()


def test_alg_none_rejected(client: TestClient) -> None:
    tok = f"{_b64({'alg': 'none', 'typ': 'JWT'})}.{_b64(_claims())}."
    _denied(client.get("/v1/me", headers=auth(tok)))


def test_hs256_signed_with_public_key_rejected(client: TestClient, resolver: _Resolver) -> None:
    pem = resolver.key.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    import hashlib
    import hmac
    head, body = _b64({"alg": "HS256", "typ": "JWT"}), _b64(_claims())
    sig = base64.urlsafe_b64encode(hmac.new(pem, f"{head}.{body}".encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
    _denied(client.get("/v1/me", headers=auth(f"{head}.{body}.{sig}")))


def test_tampered_payload_rejected(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    head, _, sig = token().split(".")
    _denied(client.get("/v1/me", headers=auth(f"{head}.{_b64(_claims(sub='admin'))}.{sig}")))


def test_wrong_signing_key_rejected(client: TestClient) -> None:
    from cryptography.hazmat.primitives.asymmetric import rsa
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    _denied(client.get("/v1/me", headers=auth(jwt.encode(_claims(), other, algorithm="RS256"))))


@pytest.mark.parametrize("claim", ["sub", "iss", "aud"])
def test_missing_required_claim_rejected(client: TestClient, resolver: _Resolver, claim: str) -> None:
    c = _claims()
    del c[claim]  # the token fixture would refill a missing sub, so sign directly
    _denied(client.get("/v1/me", headers=auth(jwt.encode(c, resolver.key, algorithm="RS256"))))


def test_future_nbf_rejected(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    _denied(client.get("/v1/me", headers=auth(token(nbf=int(time.time()) + 3600))))


@pytest.mark.parametrize("header", ["", "Bearer", "Bearer ", "Basic abc", "Token abc"])
def test_malformed_authorization_header_rejected(client: TestClient, header: str) -> None:
    _denied(client.get("/v1/me", headers={"Authorization": header}))


def test_valid_token_accepted_after_failures(client: TestClient, token) -> None:  # type: ignore[no-untyped-def]
    _denied(client.get("/v1/me", headers=auth("x.y.z")))
    assert client.get("/v1/me", headers=auth(token())).status_code in (200, 404)
