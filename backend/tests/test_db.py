import psycopg
import pytest

from app.core import db


def test_get_conn_reintenta_una_vez(monkeypatch) -> None:
    llamadas = []

    def connect_falla_primero():
        llamadas.append(1)
        if len(llamadas) == 1:
            raise psycopg.OperationalError("connection timeout expired")
        return "conexion"

    monkeypatch.setattr(db, "_conn", None)
    monkeypatch.setattr(db, "connect", connect_falla_primero)
    assert next(db.get_conn()) == "conexion"
    assert len(llamadas) == 2


def test_get_conn_no_reintenta_indefinidamente(monkeypatch) -> None:
    def siempre_falla():
        raise psycopg.OperationalError("down")

    monkeypatch.setattr(db, "_conn", None)
    monkeypatch.setattr(db, "connect", siempre_falla)
    with pytest.raises(psycopg.OperationalError):
        next(db.get_conn())
