"""Password hashing (Argon2id) and session tokens (JWT in an httpOnly cookie)."""

import os
import time

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

COOKIE_NAME = "bp_sesion"
SESSION_SECONDS = 8 * 60 * 60
_AUDIENCE = "banco-puente-web"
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


def create_session_token(user_id: str, clave_version: int) -> str:
    now = int(time.time())
    claims = {"sub": user_id, "cv": clave_version, "aud": _AUDIENCE, "iat": now, "exp": now + SESSION_SECONDS}
    return jwt.encode(claims, _secret(), algorithm="HS256")


def read_session_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, _secret(), algorithms=["HS256"], audience=_AUDIENCE)
    except jwt.PyJWTError:
        return None
