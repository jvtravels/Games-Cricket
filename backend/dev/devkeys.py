"""LOCAL DEVELOPMENT ONLY. A throwaway RSA key (git-ignored) signs dev tokens that the dev server
accepts. Production and staging never import this: they validate real Supabase JWKS."""
import time
from pathlib import Path
from typing import Any

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

ISS = "http://localhost/dev-issuer"
AUD = "authenticated"
KEY_PATH = Path(__file__).with_name(".dev-key.pem")  # *.pem is git-ignored


def private_key() -> Any:
    if KEY_PATH.exists():
        return serialization.load_pem_private_key(KEY_PATH.read_bytes(), password=None)
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    KEY_PATH.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                           serialization.NoEncryption()))
    KEY_PATH.chmod(0o600)
    return key


def make_token(sub: str, minutes: int = 60) -> str:
    claims = {"sub": sub, "iss": ISS, "aud": AUD, "exp": int(time.time()) + minutes * 60}
    return jwt.encode(claims, private_key(), algorithm="RS256")
