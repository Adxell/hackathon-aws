"""Registro, ingreso, salida, cambio de clave y usuario actual."""

import os
from datetime import datetime
from typing import Annotated

import psycopg
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.db import get_conn
from app.security import (
    COOKIE_NAME,
    SESSION_SECONDS,
    MCP_SECONDS,
    create_mcp_token,
    create_session_token,
    hash_password,
    read_session_token,
    verify_password,
)

router = APIRouter(prefix="/api")

Cedula = Annotated[str, Field(pattern=r"^\d{6,10}$")]
Clave = Annotated[str, Field(min_length=8, max_length=128)]
Conn = Annotated[psycopg.Connection, Depends(get_conn)]


class RegistroIn(BaseModel):
    cedula: Cedula
    nombre: Annotated[str, Field(min_length=2, max_length=80)]
    clave: Clave


class IngresoIn(BaseModel):
    cedula: Cedula
    clave: Annotated[str, Field(min_length=1, max_length=128)]


class CambioClaveIn(BaseModel):
    clave_actual: Annotated[str, Field(min_length=1, max_length=128)]
    clave_nueva: Clave


class UsuarioOut(BaseModel):
    id: str
    cedula: str
    nombre: str
    creado_en: datetime


def _to_out(row: dict) -> UsuarioOut:
    return UsuarioOut(id=str(row["id"]), cedula=row["cedula"], nombre=row["nombre"], creado_en=row["creado_en"])


def _set_session(response: Response, row: dict) -> None:
    response.set_cookie(
        COOKIE_NAME,
        create_session_token(str(row["id"]), row["clave_version"]),
        max_age=SESSION_SECONDS,
        httponly=True,
        secure=os.environ.get("COOKIE_SECURE", "1") != "0",
        samesite="lax",
        path="/api",
    )


def current_user(conn: Conn, bp_sesion: Annotated[str | None, Cookie()] = None) -> dict:
    claims = read_session_token(bp_sesion) if bp_sesion else None
    if claims:
        row = conn.execute(
            "SELECT id, cedula, nombre, creado_en, clave_hash, clave_version FROM usuarios WHERE id = %s",
            (claims["sub"],),
        ).fetchone()
        # A password change bumps clave_version, which invalidates every older session.
        if row and row["clave_version"] == claims.get("cv"):
            return row
    raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Inicia sesión para continuar.")


CurrentUser = Annotated[dict, Depends(current_user)]


@router.post("/auth/registro", status_code=status.HTTP_201_CREATED)
def registro(body: RegistroIn, response: Response, conn: Conn) -> UsuarioOut:
    try:
        row = conn.execute(
            "INSERT INTO usuarios (cedula, nombre, clave_hash) VALUES (%s, %s, %s) "
            "RETURNING id, cedula, nombre, creado_en, clave_version",
            (body.cedula, body.nombre.strip(), hash_password(body.clave)),
        ).fetchone()
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe una cuenta con esa cédula.") from None
    _set_session(response, row)
    return _to_out(row)


@router.post("/auth/ingresar")
def ingresar(body: IngresoIn, response: Response, conn: Conn) -> UsuarioOut:
    row = conn.execute(
        "SELECT id, cedula, nombre, creado_en, clave_hash, clave_version FROM usuarios WHERE cedula = %s",
        (body.cedula,),
    ).fetchone()
    if not verify_password(row["clave_hash"] if row else None, body.clave):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Cédula o contraseña incorrecta.")
    _set_session(response, row)
    return _to_out(row)


@router.post("/auth/salir", status_code=status.HTTP_204_NO_CONTENT)
def salir(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/api")


@router.get("/yo")
def yo(user: CurrentUser) -> UsuarioOut:
    return _to_out(user)


@router.post("/auth/clave")
def cambiar_clave(body: CambioClaveIn, user: CurrentUser, response: Response, conn: Conn) -> UsuarioOut:
    if not verify_password(user["clave_hash"], body.clave_actual):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "La contraseña actual no es correcta.")
    row = conn.execute(
        "UPDATE usuarios SET clave_hash = %s, clave_version = clave_version + 1 WHERE id = %s "
        "RETURNING id, cedula, nombre, creado_en, clave_version",
        (hash_password(body.clave_nueva), user["id"]),
    ).fetchone()
    _set_session(response, row)
    return _to_out(row)


@router.post("/asistente/token")
def token_asistente(user: CurrentUser) -> dict:
    """Short-lived read-only token the web hands to the voice assistant for the MCP server."""
    return {"token": create_mcp_token(str(user["id"]), user["clave_version"]), "expira_en": MCP_SECONDS}
