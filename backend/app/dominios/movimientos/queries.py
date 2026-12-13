import uuid
from datetime import date

from sqlalchemy import BigInteger, Date, Row, cast, delete, func, insert, select, tuple_
from sqlalchemy.orm import Session

from app.core.modelos import Movimiento

# "Today" in Colombia, the same calendar the web shows and the seed writes.
_HOY = cast(func.timezone("America/Bogota", func.now()), Date)


def pagina(session: Session, usuario_id: uuid.UUID, limite: int, despues_de: tuple[date, int] | None) -> list[Movimiento]:
    """Up to `limite` rows, newest first, strictly after the (fecha, id) cursor; served by movimientos_usuario_fecha."""
    stmt = select(Movimiento).where(Movimiento.usuario_id == usuario_id)
    if despues_de:
        stmt = stmt.where(tuple_(Movimiento.fecha, Movimiento.id) < tuple_(*despues_de))
    return list(session.scalars(stmt.order_by(Movimiento.fecha.desc(), Movimiento.id.desc()).limit(limite)))


def suma(expr):
    """SUM over bigint is numeric (Decimal) in Postgres; back to bigint so the API returns plain integers."""
    return cast(expr, BigInteger)


def _en_ventana(dias: int):
    return (Movimiento.fecha > _HOY - dias) & (Movimiento.fecha <= _HOY)


def totales(session: Session, usuario_id: uuid.UUID, dias: int) -> Row:
    """saldo (all rows), ingresos and gastos (positive number) within the last `dias` days."""
    return session.execute(
        select(
            suma(func.coalesce(func.sum(Movimiento.monto), 0)).label("saldo"),
            suma(func.coalesce(func.sum(Movimiento.monto).filter((Movimiento.monto > 0) & _en_ventana(dias)), 0)).label("ingresos"),
            suma(func.coalesce(-func.sum(Movimiento.monto).filter((Movimiento.monto < 0) & _en_ventana(dias)), 0)).label("gastos"),
        ).where(Movimiento.usuario_id == usuario_id)
    ).one()


def gastos_por_categoria(session: Session, usuario_id: uuid.UUID, dias: int) -> list[Row]:
    total = suma(-func.sum(Movimiento.monto)).label("total")
    return list(
        session.execute(
            select(Movimiento.categoria, total)
            .where(Movimiento.usuario_id == usuario_id, Movimiento.monto < 0, _en_ventana(dias))
            .group_by(Movimiento.categoria)
            .order_by(total.desc(), Movimiento.categoria)
        )
    )


def crear(session: Session, usuario_id: uuid.UUID, fecha: date, descripcion: str, categoria: str, monto: int) -> None:
    session.add(Movimiento(usuario_id=usuario_id, fecha=fecha, descripcion=descripcion, categoria=categoria, monto=monto))


def reemplazar(session: Session, usuario_id: uuid.UUID, filas: list[tuple[date, str, str, int]]) -> None:
    """Deletes the user's movimientos and bulk-inserts (fecha, descripcion, categoria, monto) rows."""
    session.execute(delete(Movimiento).where(Movimiento.usuario_id == usuario_id))
    if filas:
        session.execute(
            insert(Movimiento),
            [dict(usuario_id=usuario_id, fecha=f, descripcion=d, categoria=c, monto=m) for f, d, c, m in filas],
        )
