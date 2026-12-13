import psycopg

_COLUMNAS = "id, monto, plazo_meses, cuota, creado_en"


def listar(conn: psycopg.Connection, usuario_id: str) -> list[dict]:
    return conn.execute(f"SELECT {_COLUMNAS} FROM creditos WHERE usuario_id = %s ORDER BY id", (usuario_id,)).fetchall()


def contar(conn: psycopg.Connection, usuario_id: str) -> int:
    return conn.execute("SELECT count(*) AS n FROM creditos WHERE usuario_id = %s", (usuario_id,)).fetchone()["n"]


def crear(conn: psycopg.Connection, usuario_id: str, monto: int, plazo_meses: int, cuota: int) -> dict:
    return conn.execute(
        f"INSERT INTO creditos (usuario_id, monto, plazo_meses, cuota) VALUES (%s, %s, %s, %s) RETURNING {_COLUMNAS}",
        (usuario_id, monto, plazo_meses, cuota),
    ).fetchone()
