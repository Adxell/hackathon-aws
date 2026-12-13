import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.modelos import Credito


def listar(session: Session, usuario_id: uuid.UUID) -> list[Credito]:
    return list(session.scalars(select(Credito).where(Credito.usuario_id == usuario_id).order_by(Credito.id)))


def contar(session: Session, usuario_id: uuid.UUID) -> int:
    return session.scalar(select(func.count()).select_from(Credito).where(Credito.usuario_id == usuario_id)) or 0


def crear(session: Session, usuario_id: uuid.UUID, monto: int, plazo_meses: int, cuota: int) -> Credito:
    """Flushes so the database fills creado_en (today in Bogotá)."""
    credito = Credito(usuario_id=usuario_id, monto=monto, plazo_meses=plazo_meses, cuota=cuota)
    session.add(credito)
    session.flush()
    return credito
