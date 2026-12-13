"""Movimientos del usuario actual y generación de movimientos de prueba."""

import random
from datetime import date, timedelta

from fastapi import APIRouter
from pydantic import BaseModel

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


@router.post("/movimientos/seed")
def seed(user: CurrentUser, conn: Conn) -> list[MovimientoOut]:
    """Replaces the current user's movimientos with a fresh random set (only theirs)."""
    filas = _generar(date.today(), random.Random())
    with conn.transaction():
        conn.execute("DELETE FROM movimientos WHERE usuario_id = %s", (user["id"],))
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO movimientos (usuario_id, fecha, descripcion, categoria, monto)"
                " VALUES (%s, %s, %s, %s, %s)",
                [(user["id"], *f) for f in filas],
            )
    return _listar(conn, user["id"])
