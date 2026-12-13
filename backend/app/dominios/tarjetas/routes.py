import random

from fastapi import APIRouter, status

from app.core.db import Conn
from app.core.errores import ErrorApp
from app.dominios.auth import queries as usuarios
from app.dominios.auth.sesion import ESCRITURA, LECTURA, UsuarioActual
from app.dominios.tarjetas import queries
from app.dominios.tarjetas.schemas import MAX_TARJETAS, SolicitudTarjetaIn, TarjetaOut, calcular_tarjeta

router = APIRouter(prefix="/api/tarjetas", tags=["tarjetas"], dependencies=[LECTURA])


@router.get("")
def listar(user: UsuarioActual, conn: Conn) -> list[TarjetaOut]:
    return [TarjetaOut(**r) for r in queries.listar(conn, user["id"])]


@router.post("/solicitar", status_code=status.HTTP_201_CREATED, dependencies=[ESCRITURA])
def solicitar(body: SolicitudTarjetaIn, user: UsuarioActual, conn: Conn) -> TarjetaOut:
    nombre, cupo = calcular_tarjeta(body.ingresos)
    with conn.transaction():
        usuarios.bloquear(conn, user["id"])  # so two parallel requests cannot pass the limit together
        if queries.contar(conn, user["id"]) >= MAX_TARJETAS:
            raise ErrorApp(409, f"Ya tienes el máximo de {MAX_TARJETAS} tarjetas de prueba.", "maximo_tarjetas")
        row = queries.crear(conn, user["id"], nombre, f"{random.randint(0, 9999):04d}", cupo, 0, random.choice((5, 15, 25)))
    return TarjetaOut(**row)
