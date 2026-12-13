"""Password hashing (Argon2id) and session tokens (JWT in an httpOnly cookie)."""

import os
import time

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

COOKIE_NAME = "bp_sesion"
SESSION_SECONDS = 8 * 60 * 60
_AUDIENCE = "banco-puente-web"
MCP_AUDIENCE = "banco-puente-mcp"
MCP_SCOPE = "movimientos:leer"
MCP_SECONDS = 30 * 60  # Matches the LiveKit room token TTL.
_hasher = PasswordHasher()
# Verified against unknown cédulas so login timing does not reveal which accounts exist.
_DUMMY_HASH = _hasher.hash("banco-puente-dummy-password")


def _secret() -> str:
    secret = os.environ.get("JWT_SECRET", "")
    if len(secret) < 32:
        raise RuntimeError("JWT_SECRET must be set and at least 32 characters long")
    return secret


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    try:
        return _hasher.verify(password_hash or _DUMMY_HASH, password) and password_hash is not None
    except (VerificationError, InvalidHashError):
        return False


def _create(user_id: str, clave_version: int, audience: str, seconds: int, **extra) -> str:
    now = int(time.time())
    claims = {"sub": user_id, "cv": clave_version, "aud": audience, "iat": now, "exp": now + seconds, **extra}
    return jwt.encode(claims, _secret(), algorithm="HS256")


def _read(token: str, audience: str) -> dict | None:
    try:
        return jwt.decode(token, _secret(), algorithms=["HS256"], audience=audience)
    except jwt.PyJWTError:
        return None


def create_session_token(user_id: str, clave_version: int) -> str:
    return _create(user_id, clave_version, _AUDIENCE, SESSION_SECONDS)


def read_session_token(token: str) -> dict | None:
    return _read(token, _AUDIENCE)


def create_mcp_token(user_id: str, clave_version: int) -> str:
    """Read-only token the voice assistant forwards to the MCP server; a different audience,
    so it can never be used as a web session cookie (and vice versa)."""
    return _create(user_id, clave_version, MCP_AUDIENCE, MCP_SECONDS, scope=MCP_SCOPE)


def read_mcp_token(token: str) -> dict | None:
    return _read(token, MCP_AUDIENCE)
