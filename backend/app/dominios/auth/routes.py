"""Registro, ingreso, salida, cambio de clave, usuario actual y token del asistente."""

import psycopg
from fastapi import APIRouter, Response, status

from app.core.db import Conn
from app.core.errores import ErrorApp
from app.core.limites import limitar
from app.core.security import COOKIE_NAME, MCP_SECONDS, create_mcp_token, hash_password, verify_password
from app.dominios.auth import queries
from app.dominios.auth.schemas import CambioClaveIn, IngresoIn, RegistroIn, TokenAsistenteOut, UsuarioOut
from app.dominios.auth.sesion import LECTURA, UsuarioActual, limite_por_usuario, poner_sesion

router = APIRouter(prefix="/api", tags=["auth"])


@router.post("/auth/registro", status_code=status.HTTP_201_CREATED)
def registro(body: RegistroIn, response: Response, conn: Conn) -> UsuarioOut:
    limitar(conn, "registro", body.cedula, 5, 60)
    try:
        row = queries.crear(conn, body.cedula, body.nombre.strip(), hash_password(body.clave))
    except psycopg.errors.UniqueViolation:
        raise ErrorApp(409, "Ya existe una cuenta con esa cédula.", "cedula_registrada") from None
    poner_sesion(response, row)
    return UsuarioOut.de_fila(row)


@router.post("/auth/ingresar")
def ingresar(body: IngresoIn, response: Response, conn: Conn) -> UsuarioOut:
    # Per cédula, so guessing one account's password is capped even from many IPs.
    limitar(conn, "ingresar", body.cedula, 5, 60)
    row = queries.por_cedula(conn, body.cedula)
    if not verify_password(row["clave_hash"] if row else None, body.clave):
        raise ErrorApp(401, "Cédula o contraseña incorrecta.", "credenciales_invalidas")
    poner_sesion(response, row)
    return UsuarioOut.de_fila(row)


@router.post("/auth/salir", status_code=status.HTTP_204_NO_CONTENT)
def salir(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/api")


@router.get("/yo", dependencies=[LECTURA])
def yo(user: UsuarioActual) -> UsuarioOut:
    return UsuarioOut.de_fila(user)


@router.post("/auth/clave", dependencies=[limite_por_usuario("clave", 5)])
def cambiar_clave(body: CambioClaveIn, user: UsuarioActual, response: Response, conn: Conn) -> UsuarioOut:
    if not verify_password(user["clave_hash"], body.clave_actual):
        raise ErrorApp(401, "La contraseña actual no es correcta.", "clave_incorrecta")
    row = queries.cambiar_clave(conn, user["id"], hash_password(body.clave_nueva))
    poner_sesion(response, row)
    return UsuarioOut.de_fila(row)


@router.post("/asistente/token", dependencies=[LECTURA])
def token_asistente(user: UsuarioActual) -> TokenAsistenteOut:
    """Short-lived read-only token the web hands to the voice assistant for the MCP server."""
    return TokenAsistenteOut(token=create_mcp_token(str(user["id"]), user["clave_version"]), expira_en=MCP_SECONDS)
