"""Password hashing (scrypt) and HS256 JWT token management."""

from datetime import UTC, datetime, timedelta
import hashlib
import hmac
import os
import secrets
from typing import Any

import jwt

from chatbot.memory.auth_store import AuthStore, UserRecord


JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 24


def hash_password(password: str) -> str:
    """Hash a password with a random 16-byte salt using scrypt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=16384,
        r=8,
        p=1,
        dklen=32,
    )
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored scrypt hash in constant time."""
    try:
        scheme, salt_hex, expected_hex = stored_hash.split("$", 2)
        if scheme != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(expected_hex)
    except ValueError:
        return False

    actual = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=16384,
        r=8,
        p=1,
        dklen=32,
    )
    return hmac.compare_digest(actual, expected)


def get_jwt_secret(auth_store: AuthStore) -> str:
    """Return JWT_SECRET_KEY from env, or persist a generated secret in SQLite."""
    env_secret = os.getenv("JWT_SECRET_KEY", "").strip()
    if env_secret:
        return env_secret
    return auth_store.get_or_create_jwt_secret()


def create_access_token(
    user: UserRecord,
    secret: str,
    expires_hours: int = JWT_EXPIRE_HOURS,
) -> str:
    """Issue a signed HS256 JWT access token for an authenticated user."""
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": user.id,
        "email": user.email,
        "name": user.name,
        "iat": now,
        "exp": now + timedelta(hours=expires_hours),
    }
    return jwt.encode(payload, secret, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str, secret: str) -> dict[str, Any]:
    """Decode and validate an HS256 JWT access token."""
    return jwt.decode(token, secret, algorithms=[JWT_ALGORITHM])
