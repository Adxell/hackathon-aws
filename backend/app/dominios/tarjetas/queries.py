import uuid

from sqlalchemy import delete, func, insert, select
from sqlalchemy.orm import Session

from app.core.modelos import Tarjeta


def listar(session: Session, usuario_id: uuid.UUID) -> list[Tarjeta]:
    return list(session.scalars(select(Tarjeta).where(Tarjeta.usuario_id == usuario_id).order_by(Tarjeta.id)))


def contar(session: Session, usuario_id: uuid.UUID) -> int:
    return session.scalar(select(func.count()).select_from(Tarjeta).where(Tarjeta.usuario_id == usuario_id)) or 0


def crear(session: Session, usuario_id: uuid.UUID, nombre: str, ultimos4: str, cupo: int, usado: int, dia_corte: int) -> Tarjeta:
    tarjeta = Tarjeta(usuario_id=usuario_id, nombre=nombre, ultimos4=ultimos4, cupo=cupo, usado=usado, dia_corte=dia_corte)
    session.add(tarjeta)
    session.flush()
    return tarjeta


def reemplazar(session: Session, usuario_id: uuid.UUID, tarjetas: list[tuple[str, str, int, int, int]]) -> None:
    """Deletes the user's cards and bulk-inserts (nombre, ultimos4, cupo, usado, dia_corte) rows."""
    session.execute(delete(Tarjeta).where(Tarjeta.usuario_id == usuario_id))
    if tarjetas:
        session.execute(
            insert(Tarjeta),
            [dict(usuario_id=usuario_id, nombre=n, ultimos4=u, cupo=c, usado=us, dia_corte=d) for n, u, c, us, d in tarjetas],
        )
