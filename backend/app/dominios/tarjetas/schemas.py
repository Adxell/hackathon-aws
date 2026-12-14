from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

MAX_TARJETAS = 4
UMBRAL_ORO = 4_000_000


class SolicitudTarjetaIn(BaseModel):
    # Same choices and minimum as the web form; ingresos only sizes the cupo and is never stored.
    ocupacion: Literal["empleado", "independiente", "pensionado", "estudiante"]
    ingresos: Annotated[int, Field(ge=500_000, le=1_000_000_000)]


class TarjetaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)  # disponible comes from Tarjeta.disponible

    id: int
    nombre: str
    ultimos4: str
    cupo: int
    usado: int
    disponible: int
    dia_corte: int


def calcular_tarjeta(ingresos: int) -> tuple[str, int]:
    """(producto, cupo): twice the monthly income, in 100k steps, between 1M and 20M."""
    nombre = "Tarjeta Puente Oro" if ingresos >= UMBRAL_ORO else "Tarjeta Puente Clásica"
    return nombre, max(1_000_000, min(20_000_000, ingresos * 2 // 100_000 * 100_000))
