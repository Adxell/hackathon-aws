import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.modelos import Usuario


def por_id(session: Session, usuario_id: str | uuid.UUID) -> Usuario | None:
    try:
        clave = usuario_id if isinstance(usuario_id, uuid.UUID) else uuid.UUID(usuario_id)
    except ValueError:  # a signed token always carries a UUID; anything else is simply "no user"
        return None
    return session.get(Usuario, clave)


def por_cedula(session: Session, cedula: str) -> Usuario | None:
    return session.scalars(select(Usuario).where(Usuario.cedula == cedula)).one_or_none()


def crear(session: Session, cedula: str, nombre: str, clave_hash: str) -> Usuario:
    """Flushes so the database assigns id, clave_version and creado_en.
    Raises sqlalchemy.exc.IntegrityError when the cédula already has an account."""
    usuario = Usuario(cedula=cedula, nombre=nombre, clave_hash=clave_hash)
    session.add(usuario)
    session.flush()
    return usuario


def cambiar_clave(session: Session, usuario: Usuario, clave_hash: str) -> None:
    # Bumping clave_version invalidates every older session and assistant token.
    usuario.clave_hash = clave_hash
    usuario.clave_version = Usuario.clave_version + 1  # SQL-side increment, safe against a concurrent change
    session.flush()
    session.refresh(usuario, ["clave_version"])


def bloquear(session: Session, usuario_id: uuid.UUID) -> None:
    """Row lock inside the current transaction: serializes one user's concurrent requests (e.g. product limits)."""
    session.execute(select(Usuario.id).where(Usuario.id == usuario_id).with_for_update())
