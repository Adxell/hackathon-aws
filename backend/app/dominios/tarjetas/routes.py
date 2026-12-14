import random

from fastapi import APIRouter, status

from app.core.db import Sesion
from app.core.errores import ErrorApp
from app.dominios.auth import queries as usuarios
from app.dominios.auth.sesion import ESCRITURA, LECTURA, UsuarioActual
from app.dominios.tarjetas import queries
from app.dominios.tarjetas.schemas import MAX_TARJETAS, SolicitudTarjetaIn, TarjetaOut, calcular_tarjeta

router = APIRouter(prefix="/api/tarjetas", tags=["tarjetas"], dependencies=[LECTURA])


@router.get("")
def listar(user: UsuarioActual, session: Sesion) -> list[TarjetaOut]:
    return [TarjetaOut.model_validate(t) for t in queries.listar(session, user.id)]


@router.post("/solicitar", status_code=status.HTTP_201_CREATED, dependencies=[ESCRITURA])
def solicitar(body: SolicitudTarjetaIn, user: UsuarioActual, session: Sesion) -> TarjetaOut:
    nombre, cupo = calcular_tarjeta(body.ingresos)
    usuarios.bloquear(session, user.id)  # so two parallel requests cannot pass the limit together
    if queries.contar(session, user.id) >= MAX_TARJETAS:
        raise ErrorApp(409, f"Ya tienes el máximo de {MAX_TARJETAS} tarjetas de prueba.", "maximo_tarjetas")
    tarjeta = queries.crear(session, user.id, nombre, f"{random.randint(0, 9999):04d}", cupo, 0, random.choice((5, 15, 25)))
    session.commit()
    return TarjetaOut.model_validate(tarjeta)
