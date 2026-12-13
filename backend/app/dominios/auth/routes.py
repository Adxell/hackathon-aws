"""Registro, ingreso, salida, cambio de clave, usuario actual y token del asistente."""

import psycopg
from fastapi import APIRouter, Response, status
from sqlalchemy.exc import IntegrityError

from app.core.db import Sesion
from app.core.errores import ErrorApp
from app.core.limites import limitar
from app.core.security import COOKIE_NAME, MCP_SECONDS, create_mcp_token, hash_password, verify_password
from app.dominios.auth import queries
from app.dominios.auth.schemas import CambioClaveIn, IngresoIn, RegistroIn, TokenAsistenteOut, UsuarioOut
from app.dominios.auth.sesion import LECTURA, UsuarioActual, limite_por_usuario, poner_sesion

router = APIRouter(prefix="/api", tags=["auth"])


@router.post("/auth/registro", status_code=status.HTTP_201_CREATED)
def registro(body: RegistroIn, response: Response, session: Sesion) -> UsuarioOut:
    limitar(session, "registro", body.cedula, 5, 60)
    try:
        usuario = queries.crear(session, body.cedula, body.nombre.strip(), hash_password(body.clave))
        session.commit()
    except IntegrityError as e:
        session.rollback()
        if isinstance(e.orig, psycopg.errors.UniqueViolation):
            raise ErrorApp(409, "Ya existe una cuenta con esa cédula.", "cedula_registrada") from None
        raise
    poner_sesion(response, usuario)
    return UsuarioOut.model_validate(usuario)


@router.post("/auth/ingresar")
def ingresar(body: IngresoIn, response: Response, session: Sesion) -> UsuarioOut:
    # Per cédula, so guessing one account's password is capped even from many IPs.
    limitar(session, "ingresar", body.cedula, 5, 60)
    usuario = queries.por_cedula(session, body.cedula)
    if not verify_password(usuario.clave_hash if usuario else None, body.clave):
        raise ErrorApp(401, "Cédula o contraseña incorrecta.", "credenciales_invalidas")
    poner_sesion(response, usuario)
    return UsuarioOut.model_validate(usuario)


@router.post("/auth/salir", status_code=status.HTTP_204_NO_CONTENT)
def salir(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/api")


@router.get("/yo", dependencies=[LECTURA])
def yo(user: UsuarioActual) -> UsuarioOut:
    return UsuarioOut.model_validate(user)


@router.post("/auth/clave", dependencies=[limite_por_usuario("clave", 5)])
def cambiar_clave(body: CambioClaveIn, user: UsuarioActual, response: Response, session: Sesion) -> UsuarioOut:
    if not verify_password(user.clave_hash, body.clave_actual):
        raise ErrorApp(401, "La contraseña actual no es correcta.", "clave_incorrecta")
    queries.cambiar_clave(session, user, hash_password(body.clave_nueva))
    session.commit()
    poner_sesion(response, user)
    return UsuarioOut.model_validate(user)


@router.post("/asistente/token", dependencies=[LECTURA])
def token_asistente(user: UsuarioActual) -> TokenAsistenteOut:
    """Short-lived read-only token the web hands to the voice assistant for the MCP server."""
    return TokenAsistenteOut(token=create_mcp_token(str(user.id), user.clave_version), expira_en=MCP_SECONDS)
