"""The ORM models mirror migrations/*.sql: same tables, same columns, compatible types."""

from sqlalchemy import BigInteger, Date, Integer, SmallInteger, String, Text, Uuid
from sqlalchemy.dialects.postgresql import TIMESTAMP

from app.core.modelos import Base

_TIPOS = {
    "uuid": Uuid,
    "text": Text,
    "character": String,
    "integer": Integer,
    "bigint": BigInteger,
    "smallint": SmallInteger,
    "date": Date,
    "timestamp with time zone": TIMESTAMP,
}


def test_modelos_coinciden_con_las_migraciones(conn) -> None:
    for tabla in Base.metadata.sorted_tables:
        columnas = {
            r["column_name"]: r
            for r in conn.execute(
                "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = %s",
                (tabla.name,),
            ).fetchall()
        }
        assert columnas, f"la tabla {tabla.name} no existe"
        assert set(columnas) == {c.name for c in tabla.columns}, tabla.name
        for c in tabla.columns:
            real = columnas[c.name]
            assert isinstance(c.type, _TIPOS[real["data_type"]]), f"{tabla.name}.{c.name}: {real['data_type']} vs {c.type!r}"
            assert c.nullable == (real["is_nullable"] == "YES"), f"{tabla.name}.{c.name} nullable"
