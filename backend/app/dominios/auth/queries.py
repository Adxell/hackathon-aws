import psycopg

_COLUMNAS = "id, cedula, nombre, creado_en, clave_hash, clave_version"
_PUBLICAS = "id, cedula, nombre, creado_en, clave_version"


def por_id(conn: psycopg.Connection, usuario_id: str) -> dict | None:
    return conn.execute(f"SELECT {_COLUMNAS} FROM usuarios WHERE id = %s", (usuario_id,)).fetchone()


def por_cedula(conn: psycopg.Connection, cedula: str) -> dict | None:
    return conn.execute(f"SELECT {_COLUMNAS} FROM usuarios WHERE cedula = %s", (cedula,)).fetchone()


def crear(conn: psycopg.Connection, cedula: str, nombre: str, clave_hash: str) -> dict:
    """Raises psycopg.errors.UniqueViolation when the cédula already has an account."""
    return conn.execute(
        f"INSERT INTO usuarios (cedula, nombre, clave_hash) VALUES (%s, %s, %s) RETURNING {_PUBLICAS}",
        (cedula, nombre, clave_hash),
    ).fetchone()


def cambiar_clave(conn: psycopg.Connection, usuario_id: str, clave_hash: str) -> dict:
    # Bumping clave_version invalidates every older session and assistant token.
    return conn.execute(
        f"UPDATE usuarios SET clave_hash = %s, clave_version = clave_version + 1 WHERE id = %s RETURNING {_PUBLICAS}",
        (clave_hash, usuario_id),
    ).fetchone()


def bloquear(conn: psycopg.Connection, usuario_id: str) -> None:
    """Row lock inside a transaction: serializes one user's concurrent requests (e.g. product limits)."""
    conn.execute("SELECT 1 FROM usuarios WHERE id = %s FOR UPDATE", (usuario_id,))
