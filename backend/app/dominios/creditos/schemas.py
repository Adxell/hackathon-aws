import math
from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

MAX_CREDITOS = 3
TASA_MENSUAL = 0.015  # same fixed demo rate the web simulator shows (estimateMonthlyPayment)


class SolicitudCreditoIn(BaseModel):
    # Same limits as the web form; ingresos stay in the browser (only checked there).
    monto: Annotated[int, Field(ge=1_000_000, le=50_000_000)]
    plazo_meses: Literal[12, 24, 36, 48, 60]


class CreditoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    monto: int
    plazo_meses: int
    cuota: int
    creado_en: date


def calcular_cuota(monto: int, meses: int, tasa: float = TASA_MENSUAL) -> int:
    """Fixed monthly payment (French amortization), rounded to the peso like the web simulator."""
    factor = (1 + tasa) ** meses
    return math.floor(monto * tasa * factor / (factor - 1) + 0.5)  # JS Math.round, not banker's rounding
