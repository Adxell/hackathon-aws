import math
from datetime import date

from pydantic import BaseModel, ConfigDict

from app.core.errores import ErrorApp

LIMITE_POR_DEFECTO = 20
LIMITE_MAXIMO = 50
# Opaque to the web: "<fecha>_<id>" of the last row shown (keyset pagination, no OFFSET).
PATRON_CURSOR = r"^\d{4}-\d{2}-\d{2}_\d{1,18}$"


class MovimientoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    fecha: date
    descripcion: str
    categoria: str
    monto: int


class PaginaMovimientos(BaseModel):
    items: list[MovimientoOut]
    siguiente: str | None  # cursor for the next page; None when there are no more rows


class GastoCategoria(BaseModel):
    categoria: str
    total: int
    porcentaje: int


class ResumenOut(BaseModel):
    """`saldo` covers every movimiento; the rest only the last `dias` days up to today (Bogotá)."""

    saldo: int
    ingresos: int
    gastos: int
    por_categoria: list[GastoCategoria]


class DatosPruebaOut(BaseModel):
    movimientos: int
    tarjetas: int


def crear_cursor(fecha: date, id_: int) -> str:
    return f"{fecha.isoformat()}_{id_}"


def leer_cursor(cursor: str) -> tuple[date, int]:
    fecha, _, id_ = cursor.partition("_")
    try:
        return date.fromisoformat(fecha), int(id_)
    except ValueError:  # matches the pattern but is not a real date, e.g. 2026-13-40
        raise ErrorApp(422, "Revisa los datos e inténtalo de nuevo.", "datos_invalidos") from None


def porcentaje(parte: int, total: int) -> int:
    return math.floor(parte * 100 / total + 0.5) if total else 0  # JS Math.round, like the web used to
