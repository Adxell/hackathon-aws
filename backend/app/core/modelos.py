"""ORM models. The SQL files in migrations/ remain the source of truth for the schema (roles,
row-level security, checks, grants); these classes mirror the columns and never create tables.
tests/test_modelos.py checks that both agree. FetchedValue marks columns the database fills in."""

import uuid
from datetime import date, datetime

from sqlalchemy import BigInteger, Date, FetchedValue, ForeignKey, Integer, SmallInteger, String, Text
from sqlalchemy.dialects.postgresql import TIMESTAMP
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Usuario(Base):
    __tablename__ = "usuarios"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, server_default=FetchedValue())
    cedula: Mapped[str] = mapped_column(Text, unique=True)
    nombre: Mapped[str] = mapped_column(Text)
    clave_hash: Mapped[str] = mapped_column(Text)
    clave_version: Mapped[int] = mapped_column(Integer, server_default=FetchedValue())
    creado_en: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=FetchedValue())

    # Server-side values (id, clave_version, creado_en) come back through RETURNING on insert.
    __mapper_args__ = {"eager_defaults": True}


class Movimiento(Base):
    __tablename__ = "movimientos"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    usuario_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    fecha: Mapped[date] = mapped_column(Date)
    descripcion: Mapped[str] = mapped_column(Text)
    categoria: Mapped[str] = mapped_column(Text)
    monto: Mapped[int] = mapped_column(BigInteger)  # COP pesos; negative = gasto


class Tarjeta(Base):
    __tablename__ = "tarjetas"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    usuario_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    nombre: Mapped[str] = mapped_column(Text)
    ultimos4: Mapped[str] = mapped_column(String(4))
    cupo: Mapped[int] = mapped_column(BigInteger)
    usado: Mapped[int] = mapped_column(BigInteger)
    dia_corte: Mapped[int] = mapped_column(SmallInteger)

    @property
    def disponible(self) -> int:
        return self.cupo - self.usado


class Credito(Base):
    __tablename__ = "creditos"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    usuario_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    monto: Mapped[int] = mapped_column(BigInteger)
    plazo_meses: Mapped[int] = mapped_column(SmallInteger)
    cuota: Mapped[int] = mapped_column(BigInteger)
    creado_en: Mapped[date] = mapped_column(Date, server_default=FetchedValue())  # today in Bogotá (migration 005)

    __mapper_args__ = {"eager_defaults": True}


class Limite(Base):
    __tablename__ = "limites"

    clave: Mapped[str] = mapped_column(Text, primary_key=True)
    ventana: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), primary_key=True)
    n: Mapped[int] = mapped_column(Integer, server_default=FetchedValue())
