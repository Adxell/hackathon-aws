"""Movimientos, tarjetas y créditos del usuario actual, y generación de datos de prueba."""

import math
import random
from datetime import date, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.auth import Conn, CurrentUser

router = APIRouter(prefix="/api")

SEED_SIZE = 30
# (descripción, categoría, monto mínimo, monto máximo) in COP; negative = gasto.
_PLANTILLAS = [
    ("Mercado del barrio", "Mercado", -250_000, -40_000),
    ("Droguería", "Salud", -90_000, -12_000),
    ("Recarga de transporte", "Transporte", -60_000, -10_000),
    ("Factura de energía", "Servicios", -180_000, -70_000),
    ("Factura de agua", "Servicios", -120_000, -40_000),
    ("Plan de celular", "Servicios", -75_000, -35_000),
    ("Restaurante", "Comida", -95_000, -18_000),
    ("Panadería", "Comida", -25_000, -4_000),
    ("Transferencia recibida", "Transferencias", 50_000, 400_000),
    ("Retiro en cajero", "Efectivo", -300_000, -50_000),
]


# (nombre, cupo) of the fictional card products; the seed gives each user one or two of them.
_PRODUCTOS_TARJETA = [("Tarjeta Puente Clásica", 2_500_000), ("Tarjeta Puente Oro", 6_000_000)]


MAX_TARJETAS = 4
UMBRAL_ORO = 4_000_000


class SolicitudTarjetaIn(BaseModel):
    # Same choices and minimum as the web form; ingresos only sizes the cupo and is never stored.
    ocupacion: Literal["empleado", "independiente", "pensionado", "estudiante"]
    ingresos: Annotated[int, Field(ge=500_000, le=1_000_000_000)]


def calcular_tarjeta(ingresos: int) -> tuple[str, int]:
    """(producto, cupo): twice the monthly income, in 100k steps, between 1M and 20M."""
    nombre = "Tarjeta Puente Oro" if ingresos >= UMBRAL_ORO else "Tarjeta Puente Clásica"
    return nombre, max(1_000_000, min(20_000_000, ingresos * 2 // 100_000 * 100_000))


class TarjetaOut(BaseModel):
    id: int
    nombre: str
    ultimos4: str
    cupo: int
    usado: int
    disponible: int
    dia_corte: int


MAX_CREDITOS = 3
TASA_MENSUAL = 0.015  # same fixed demo rate the web simulator shows (estimateMonthlyPayment)


class SolicitudCreditoIn(BaseModel):
    # Same limits as the web form; ingresos stay in the browser (only checked there).
    monto: Annotated[int, Field(ge=1_000_000, le=50_000_000)]
    plazo_meses: Literal[12, 24, 36, 48, 60]


def calcular_cuota(monto: int, meses: int, tasa: float = TASA_MENSUAL) -> int:
    """Fixed monthly payment (French amortization), rounded to the peso like the web simulator."""
    factor = (1 + tasa) ** meses
    return math.floor(monto * tasa * factor / (factor - 1) + 0.5)  # JS Math.round, not banker's rounding


class CreditoOut(BaseModel):
    id: int
    monto: int
    plazo_meses: int
    cuota: int
    creado_en: date


class MovimientoOut(BaseModel):
    id: int
    fecha: date
    descripcion: str
    categoria: str
    monto: int


def _generar(hoy: date, rng: random.Random) -> list[tuple[date, str, str, int]]:
    filas = []
    for dias in (1, 16, 31, 46):  # Twice-monthly salary keeps the demo balance realistic.
        filas.append((hoy - timedelta(days=dias), "Pago de nómina", "Ingresos", 1_800_000))
    while len(filas) < SEED_SIZE:
        desc, cat, lo, hi = rng.choice(_PLANTILLAS)
        monto = rng.randint(lo // 100, hi // 100) * 100
        filas.append((hoy - timedelta(days=rng.randint(0, 59)), desc, cat, monto))
    return filas


def _generar_tarjetas(rng: random.Random) -> list[tuple[str, str, int, int, int]]:
    productos = _PRODUCTOS_TARJETA[: rng.randint(1, len(_PRODUCTOS_TARJETA))]
    return [
        (nombre, f"{rng.randint(0, 9999):04d}", cupo, rng.randint(cupo // 1000, cupo * 7 // 1000) * 100, rng.choice((5, 15, 25)))
        for nombre, cupo in productos
    ]


def _listar(conn, usuario_id) -> list[MovimientoOut]:
    rows = conn.execute(
        "SELECT id, fecha, descripcion, categoria, monto FROM movimientos"
        " WHERE usuario_id = %s ORDER BY fecha DESC, id DESC LIMIT 100",
        (usuario_id,),
    ).fetchall()
    return [MovimientoOut(**r) for r in rows]


@router.get("/movimientos")
def listar(user: CurrentUser, conn: Conn) -> list[MovimientoOut]:
    return _listar(conn, user["id"])


@router.get("/tarjetas")
def listar_tarjetas(user: CurrentUser, conn: Conn) -> list[TarjetaOut]:
    rows = conn.execute(
        "SELECT id, nombre, ultimos4, cupo, usado, cupo - usado AS disponible, dia_corte"
        " FROM tarjetas WHERE usuario_id = %s ORDER BY id",
        (user["id"],),
    ).fetchall()
    return [TarjetaOut(**r) for r in rows]


@router.post("/tarjetas/solicitar", status_code=status.HTTP_201_CREATED)
def solicitar_tarjeta(body: SolicitudTarjetaIn, user: CurrentUser, conn: Conn) -> TarjetaOut:
    nombre, cupo = calcular_tarjeta(body.ingresos)
    with conn.transaction():
        # Row lock on the user serializes concurrent requests so the limit cannot be exceeded.
        conn.execute("SELECT 1 FROM usuarios WHERE id = %s FOR UPDATE", (user["id"],))
        total = conn.execute("SELECT count(*) AS n FROM tarjetas WHERE usuario_id = %s", (user["id"],)).fetchone()["n"]
        if total >= MAX_TARJETAS:
            raise HTTPException(status.HTTP_409_CONFLICT, f"Ya tienes el máximo de {MAX_TARJETAS} tarjetas de prueba.")
        row = conn.execute(
            "INSERT INTO tarjetas (usuario_id, nombre, ultimos4, cupo, usado, dia_corte) VALUES (%s, %s, %s, %s, 0, %s)"
            " RETURNING id, nombre, ultimos4, cupo, usado, cupo - usado AS disponible, dia_corte",
            (user["id"], nombre, f"{random.randint(0, 9999):04d}", cupo, random.choice((5, 15, 25))),
        ).fetchone()
    return TarjetaOut(**row)


@router.get("/creditos")
def listar_creditos(user: CurrentUser, conn: Conn) -> list[CreditoOut]:
    rows = conn.execute(
        "SELECT id, monto, plazo_meses, cuota, creado_en FROM creditos WHERE usuario_id = %s ORDER BY id", (user["id"],)
    ).fetchall()
    return [CreditoOut(**r) for r in rows]


@router.post("/creditos/solicitar", status_code=status.HTTP_201_CREATED)
def solicitar_credito(body: SolicitudCreditoIn, user: CurrentUser, conn: Conn) -> CreditoOut:
    cuota = calcular_cuota(body.monto, body.plazo_meses)
    with conn.transaction():
        conn.execute("SELECT 1 FROM usuarios WHERE id = %s FOR UPDATE", (user["id"],))
        total = conn.execute("SELECT count(*) AS n FROM creditos WHERE usuario_id = %s", (user["id"],)).fetchone()["n"]
        if total >= MAX_CREDITOS:
            raise HTTPException(status.HTTP_409_CONFLICT, f"Ya tienes el máximo de {MAX_CREDITOS} créditos de prueba.")
        row = conn.execute(
            "INSERT INTO creditos (usuario_id, monto, plazo_meses, cuota) VALUES (%s, %s, %s, %s)"
            " RETURNING id, monto, plazo_meses, cuota, creado_en",
            (user["id"], body.monto, body.plazo_meses, cuota),
        ).fetchone()
        # The money lands in the account, so the balance and movements reflect the loan.
        conn.execute(
            "INSERT INTO movimientos (usuario_id, fecha, descripcion, categoria, monto) VALUES (%s, %s, %s, %s, %s)",
            (user["id"], row["creado_en"], "Desembolso crédito de libre inversión", "Créditos", body.monto),
        )
    return CreditoOut(**row)


@router.post("/movimientos/seed")
def seed(user: CurrentUser, conn: Conn) -> list[MovimientoOut]:
    """Replaces the current user's movimientos and tarjetas with a fresh random set (only theirs)."""
    rng = random.Random()
    filas = _generar(date.today(), rng)
    with conn.transaction():
        conn.execute("DELETE FROM movimientos WHERE usuario_id = %s", (user["id"],))
        conn.execute("DELETE FROM tarjetas WHERE usuario_id = %s", (user["id"],))
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO movimientos (usuario_id, fecha, descripcion, categoria, monto)"
                " VALUES (%s, %s, %s, %s, %s)",
                [(user["id"], *f) for f in filas],
            )
            cur.executemany(
                "INSERT INTO tarjetas (usuario_id, nombre, ultimos4, cupo, usado, dia_corte)"
                " VALUES (%s, %s, %s, %s, %s, %s)",
                [(user["id"], *t) for t in _generar_tarjetas(rng)],
            )
    return _listar(conn, user["id"])
