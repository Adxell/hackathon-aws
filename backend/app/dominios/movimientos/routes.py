import random
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query

from app.core.db import Sesion
from app.dominios.auth.sesion import ESCRITURA, LECTURA, UsuarioActual
from app.dominios.movimientos import datos_prueba, queries
from app.dominios.movimientos.schemas import (
    LIMITE_MAXIMO,
    LIMITE_POR_DEFECTO,
    PATRON_CURSOR,
    DatosPruebaOut,
    GastoCategoria,
    MovimientoOut,
    PaginaMovimientos,
    ResumenOut,
    crear_cursor,
    leer_cursor,
    porcentaje,
)
from app.dominios.tarjetas import queries as tarjetas

router = APIRouter(prefix="/api/movimientos", tags=["movimientos"], dependencies=[LECTURA])


@router.get("")
def listar(
    user: UsuarioActual,
    session: Sesion,
    limite: Annotated[int, Query(ge=1, le=LIMITE_MAXIMO)] = LIMITE_POR_DEFECTO,
    cursor: Annotated[str | None, Query(pattern=PATRON_CURSOR)] = None,
) -> PaginaMovimientos:
    # One extra row tells whether another page exists without a COUNT query.
    filas = queries.pagina(session, user.id, limite + 1, leer_cursor(cursor) if cursor else None)
    items = filas[:limite]
    return PaginaMovimientos(
        items=[MovimientoOut.model_validate(m) for m in items],
        siguiente=crear_cursor(items[-1].fecha, items[-1].id) if len(filas) > limite else None,
    )


@router.get("/resumen")
def resumen(user: UsuarioActual, session: Sesion, dias: Annotated[int, Query(ge=1, le=365)] = 30) -> ResumenOut:
    t = queries.totales(session, user.id, dias)
    categorias = queries.gastos_por_categoria(session, user.id, dias)
    return ResumenOut(
        saldo=t.saldo,
        ingresos=t.ingresos,
        gastos=t.gastos,
        por_categoria=[GastoCategoria(categoria=c.categoria, total=c.total, porcentaje=porcentaje(c.total, t.gastos)) for c in categorias],
    )


@router.post("/seed", dependencies=[ESCRITURA])
def seed(user: UsuarioActual, session: Sesion) -> DatosPruebaOut:
    """Replaces the current user's movimientos and tarjetas with a fresh random set (only theirs)."""
    rng = random.Random()
    filas = datos_prueba.generar_movimientos(date.today(), rng)
    nuevas = datos_prueba.generar_tarjetas(rng)
    queries.reemplazar(session, user.id, filas)
    tarjetas.reemplazar(session, user.id, nuevas)
    session.commit()  # one transaction: movimientos and tarjetas are replaced together or not at all
    return DatosPruebaOut(movimientos=len(filas), tarjetas=len(nuevas))
