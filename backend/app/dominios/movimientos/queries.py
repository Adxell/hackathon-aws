from datetime import date

import psycopg

_COLUMNAS = "id, fecha, descripcion, categoria, monto"
# "Today" in Colombia, the same calendar the web shows and the seed writes.
_HOY = "(now() AT TIME ZONE 'America/Bogota')::date"


def pagina(conn: psycopg.Connection, usuario_id: str, limite: int, despues_de: tuple[date, int] | None) -> list[dict]:
    """Up to `limite` rows, newest first, strictly after the (fecha, id) cursor; served by movimientos_usuario_fecha."""
    fecha, id_ = despues_de or (None, None)
    return conn.execute(
        f"SELECT {_COLUMNAS} FROM movimientos WHERE usuario_id = %s"
        " AND (%s::date IS NULL OR (fecha, id) < (%s::date, %s::bigint))"
        " ORDER BY fecha DESC, id DESC LIMIT %s",
        (usuario_id, fecha, fecha, id_, limite),
    ).fetchall()


def totales(conn: psycopg.Connection, usuario_id: str, dias: int) -> dict:
    return conn.execute(
        "SELECT COALESCE(SUM(monto), 0)::bigint AS saldo,"
        f" COALESCE(SUM(monto) FILTER (WHERE monto > 0 AND fecha > {_HOY} - %s AND fecha <= {_HOY}), 0)::bigint AS ingresos,"
        f" COALESCE(-SUM(monto) FILTER (WHERE monto < 0 AND fecha > {_HOY} - %s AND fecha <= {_HOY}), 0)::bigint AS gastos"
        " FROM movimientos WHERE usuario_id = %s",
        (dias, dias, usuario_id),
    ).fetchone()


def gastos_por_categoria(conn: psycopg.Connection, usuario_id: str, dias: int) -> list[dict]:
    return conn.execute(
        "SELECT categoria, -SUM(monto)::bigint AS total FROM movimientos"
        f" WHERE usuario_id = %s AND monto < 0 AND fecha > {_HOY} - %s AND fecha <= {_HOY}"
        " GROUP BY categoria ORDER BY total DESC, categoria",
        (usuario_id, dias),
    ).fetchall()


def crear(conn: psycopg.Connection, usuario_id: str, fecha: date, descripcion: str, categoria: str, monto: int) -> None:
    conn.execute(
        "INSERT INTO movimientos (usuario_id, fecha, descripcion, categoria, monto) VALUES (%s, %s, %s, %s, %s)",
        (usuario_id, fecha, descripcion, categoria, monto),
    )


def reemplazar(conn: psycopg.Connection, usuario_id: str, filas: list[tuple[date, str, str, int]]) -> None:
    """Deletes the user's movimientos and inserts (fecha, descripcion, categoria, monto) rows; call inside a transaction."""
    conn.execute("DELETE FROM movimientos WHERE usuario_id = %s", (usuario_id,))
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO movimientos (usuario_id, fecha, descripcion, categoria, monto) VALUES (%s, %s, %s, %s, %s)",
            [(usuario_id, *f) for f in filas],
        )
