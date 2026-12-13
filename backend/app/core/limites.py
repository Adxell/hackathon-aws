"""Rate limiting with fixed windows stored in Postgres, so the limit holds across Lambda instances.

API Gateway already throttles the whole API (20 req/s); these limits are per person or per cédula.
"""

import hashlib
import random

import psycopg

from app.core.errores import ErrorApp


def limitar(conn: psycopg.Connection, cubo: str, quien: str, maximo: int, segundos: int) -> None:
    """Counts one request for (cubo, quien); raises 429 with Retry-After once the window holds `maximo`."""
    clave = hashlib.sha256(f"{cubo}:{quien}".encode()).hexdigest()
    fila = conn.execute(
        "INSERT INTO limites (clave, ventana) VALUES (%s, to_timestamp(floor(extract(epoch FROM now()) / %s) * %s))"
        " ON CONFLICT (clave, ventana) DO UPDATE SET n = limites.n + 1"
        " RETURNING n, ceil(extract(epoch FROM ventana) + %s - extract(epoch FROM now()))::int AS espera",
        (clave, segundos, segundos, segundos),
    ).fetchone()
    if random.random() < 0.01:  # shortcut: lazy cleanup; move to a scheduled job if the table grows.
        conn.execute("DELETE FROM limites WHERE ventana < now() - interval '1 day'")
    if fila["n"] > maximo:
        espera = max(1, fila["espera"])
        raise ErrorApp(
            429, f"Hiciste demasiadas solicitudes. Espera {espera} segundos e inténtalo de nuevo.",
            "demasiadas_solicitudes", {"Retry-After": str(espera)},
        )
