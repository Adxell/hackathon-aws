"""Session cookie and the dependencies every signed-in route uses."""

import os
from typing import Annotated

from fastapi import Cookie, Depends, Response

from app.core.db import Conn
from app.core.errores import ErrorApp
from app.core.limites import limitar
from app.core.security import COOKIE_NAME, SESSION_SECONDS, create_session_token, read_session_token
from app.dominios.auth import queries


def poner_sesion(response: Response, row: dict) -> None:
    response.set_cookie(
        COOKIE_NAME,
        create_session_token(str(row["id"]), row["clave_version"]),
        max_age=SESSION_SECONDS,
        httponly=True,
        secure=os.environ.get("COOKIE_SECURE", "1") != "0",
        samesite="lax",
        path="/api",
    )


def usuario_actual(conn: Conn, bp_sesion: Annotated[str | None, Cookie()] = None) -> dict:
    claims = read_session_token(bp_sesion) if bp_sesion else None
    if claims:
        row = queries.por_id(conn, claims["sub"])
        if row and row["clave_version"] == claims.get("cv"):
            return row
    raise ErrorApp(401, "Inicia sesión para continuar.", "sin_sesion")


UsuarioActual = Annotated[dict, Depends(usuario_actual)]


def limite_por_usuario(cubo: str, maximo: int, segundos: int = 60):
    """Dependency: at most `maximo` requests per window for the signed-in user in this bucket."""

    def _dep(user: UsuarioActual, conn: Conn) -> None:
        limitar(conn, cubo, str(user["id"]), maximo, segundos)

    return Depends(_dep)


# Every signed-in route shares this budget; sensitive writes add a stricter bucket of their own.
LECTURA = limite_por_usuario("api", 120)
ESCRITURA = limite_por_usuario("escritura", 10)
