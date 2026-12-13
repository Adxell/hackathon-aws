"""Random demo data for "Generar datos de prueba": movimientos plus one or two cards."""

import random
from datetime import date, timedelta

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
PRODUCTOS_TARJETA = [("Tarjeta Puente Clásica", 2_500_000), ("Tarjeta Puente Oro", 6_000_000)]


def generar_movimientos(hoy: date, rng: random.Random) -> list[tuple[date, str, str, int]]:
    filas = []
    for dias in (1, 16, 31, 46):  # Twice-monthly salary keeps the demo balance realistic.
        filas.append((hoy - timedelta(days=dias), "Pago de nómina", "Ingresos", 1_800_000))
    while len(filas) < SEED_SIZE:
        desc, cat, lo, hi = rng.choice(_PLANTILLAS)
        monto = rng.randint(lo // 100, hi // 100) * 100
        filas.append((hoy - timedelta(days=rng.randint(0, 59)), desc, cat, monto))
    return filas


def generar_tarjetas(rng: random.Random) -> list[tuple[str, str, int, int, int]]:
    productos = PRODUCTOS_TARJETA[: rng.randint(1, len(PRODUCTOS_TARJETA))]
    return [
        (nombre, f"{rng.randint(0, 9999):04d}", cupo, rng.randint(cupo // 1000, cupo * 7 // 1000) * 100, rng.choice((5, 15, 25)))
        for nombre, cupo in productos
    ]
