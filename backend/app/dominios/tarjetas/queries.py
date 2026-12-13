import psycopg

_COLUMNAS = "id, nombre, ultimos4, cupo, usado, cupo - usado AS disponible, dia_corte"


def listar(conn: psycopg.Connection, usuario_id: str) -> list[dict]:
    return conn.execute(f"SELECT {_COLUMNAS} FROM tarjetas WHERE usuario_id = %s ORDER BY id", (usuario_id,)).fetchall()


def contar(conn: psycopg.Connection, usuario_id: str) -> int:
    return conn.execute("SELECT count(*) AS n FROM tarjetas WHERE usuario_id = %s", (usuario_id,)).fetchone()["n"]


def crear(conn: psycopg.Connection, usuario_id: str, nombre: str, ultimos4: str, cupo: int, usado: int, dia_corte: int) -> dict:
    return conn.execute(
        "INSERT INTO tarjetas (usuario_id, nombre, ultimos4, cupo, usado, dia_corte) VALUES (%s, %s, %s, %s, %s, %s)"
        f" RETURNING {_COLUMNAS}",
        (usuario_id, nombre, ultimos4, cupo, usado, dia_corte),
    ).fetchone()


def reemplazar(conn: psycopg.Connection, usuario_id: str, tarjetas: list[tuple[str, str, int, int, int]]) -> None:
    """Deletes the user's cards and inserts (nombre, ultimos4, cupo, usado, dia_corte) rows; call inside a transaction."""
    conn.execute("DELETE FROM tarjetas WHERE usuario_id = %s", (usuario_id,))
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO tarjetas (usuario_id, nombre, ultimos4, cupo, usado, dia_corte) VALUES (%s, %s, %s, %s, %s, %s)",
            [(usuario_id, *t) for t in tarjetas],
        )
