import sys
import types

import psycopg
import pytest

from app.core import db


def test_nueva_conexion_reintenta_una_vez(monkeypatch) -> None:
    llamadas = []

    def connect_falla_primero(**_kwargs):
        llamadas.append(1)
        if len(llamadas) == 1:
            raise psycopg.OperationalError("connection timeout expired")
        return "conexion"

    monkeypatch.setattr(db.psycopg, "connect", connect_falla_primero)
    assert db._nueva_conexion() == "conexion"
    assert len(llamadas) == 2


def test_nueva_conexion_no_reintenta_indefinidamente(monkeypatch) -> None:
    def siempre_falla(**_kwargs):
        raise psycopg.OperationalError("down")

    monkeypatch.setattr(db.psycopg, "connect", siempre_falla)
    with pytest.raises(psycopg.OperationalError):
        db._nueva_conexion()


def test_cada_conexion_iam_firma_un_token_nuevo(monkeypatch) -> None:
    # Tokens are valid 15 minutes for connecting: the pool must never reuse an old one.
    firmados = []

    class RdsFalso:
        def generate_db_auth_token(self, **kw):
            firmados.append(kw)
            return f"token-{len(firmados)}"

    # boto3 comes with the Lambda runtime, not with the dev dependencies: a stand-in module is enough here.
    monkeypatch.setitem(sys.modules, "boto3", types.SimpleNamespace(client=lambda *_a, **_k: RdsFalso()))
    monkeypatch.delenv("DATABASE_URL")
    monkeypatch.setenv("DB_HOST", "db.interno")
    monkeypatch.setenv("DB_USER", "app_api")
    monkeypatch.setenv("AWS_REGION", "us-east-2")
    assert db._parametros()["password"] == "token-1"
    assert db._parametros()["password"] == "token-2"
    assert db._parametros()["sslmode"] == "require"
