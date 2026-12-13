import json

import psycopg
import pytest
from sqlalchemy import text
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.orm import Session
from fastapi.testclient import TestClient

from app.core.db import engine
from app.main import app
from app.mcp_server import consultar_como_usuario

HEADERS = {"accept": "application/json, text/event-stream", "content-type": "application/json"}


@pytest.fixture(scope="module")
def mcp_http():
    # One lifespan for the module: the MCP session manager can only be started once per process.
    with TestClient(app, base_url="https://testserver") as c:
        yield c


def usuario(cedula: str) -> TestClient:
    c = TestClient(app, base_url="https://testserver")
    assert c.post("/api/auth/registro", json={"cedula": cedula, "nombre": "U " + cedula, "clave": "clave-segura-1"}).status_code == 201
    assert c.post("/api/movimientos/seed").status_code == 200
    return c


def llamar(mcp_http: TestClient, token: str | None, tool: str, args: dict | None = None):
    headers = {**HEADERS, **({"authorization": f"Bearer {token}"} if token else {})}
    body = {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": tool, "arguments": args or {}}}
    return mcp_http.post("/api/mcp/", headers=headers, json=body)


def resultado(res) -> object:
    assert res.status_code == 200, res.text
    data = res.json()["result"]
    assert not data.get("isError"), data
    # Lists come back as structuredContent["result"]; a dict comes back as one JSON text item.
    return data["structuredContent"]["result"] if "structuredContent" in data else json.loads(data["content"][0]["text"])


def test_token_del_asistente_requiere_sesion(client: TestClient) -> None:
    assert client.post("/api/asistente/token").status_code == 401


def test_sin_token_o_con_cookie_web_no_entra(client: TestClient, mcp_http: TestClient) -> None:
    ana = usuario("31111111")
    assert llamar(mcp_http, None, "consultar_saldo").status_code == 401
    assert llamar(mcp_http, "no-es-un-jwt", "consultar_saldo").status_code == 401
    # The web session JWT has another audience, so it is not an MCP credential.
    assert llamar(mcp_http, ana.cookies.get("bp_sesion"), "consultar_saldo").status_code == 401


def test_herramientas_devuelven_solo_datos_propios(client: TestClient, conn, mcp_http: TestClient) -> None:
    ana, beto = usuario("41111111"), usuario("42222222")
    token = ana.post("/api/asistente/token").json()["token"]

    saldo_ana = ana.get("/api/movimientos/resumen").json()["saldo"]
    assert resultado(llamar(mcp_http, token, "consultar_saldo")) == {"saldo_cop": saldo_ana, "movimientos": 30}

    ultimos = resultado(llamar(mcp_http, token, "listar_movimientos", {"limite": 50}))
    assert len(ultimos) == 20  # capped
    assert set(ultimos[0]) == {"fecha", "descripcion", "categoria", "monto_cop"}
    fechas_ana = {(m["fecha"], m["descripcion"], m["monto"]) for m in ana.get("/api/movimientos?limite=50").json()["items"]}
    assert {(m["fecha"], m["descripcion"], m["monto_cop"]) for m in ultimos} <= fechas_ana

    ingresos = resultado(llamar(mcp_http, token, "listar_movimientos", {"limite": 10, "categoria": "ingresos"}))
    assert ingresos and all(m["categoria"] == "Ingresos" for m in ingresos)

    resumen = resultado(llamar(mcp_http, token, "resumen_por_categoria", {"dias": 90}))
    assert sum(r["cantidad"] for r in resumen) == 30
    assert beto.get("/api/movimientos").json()["items"]  # Beto has rows the tools never returned

    tarjetas = resultado(llamar(mcp_http, token, "listar_tarjetas"))
    propias = ana.get("/api/tarjetas").json()
    assert [(t["terminada_en"], t["disponible_cop"]) for t in tarjetas] == [(t["ultimos4"], t["disponible"]) for t in propias]

    assert resultado(llamar(mcp_http, token, "listar_creditos")) == []
    ana.post("/api/creditos/solicitar", json={"monto": 5_000_000, "plazo_meses": 24})
    beto.post("/api/creditos/solicitar", json={"monto": 9_000_000, "plazo_meses": 12})
    creditos = resultado(llamar(mcp_http, token, "listar_creditos"))
    assert [(c["monto_cop"], c["plazo_meses"], c["cuota_mensual_cop"]) for c in creditos] == [(5_000_000, 24, 249_621)]


def test_cambio_de_clave_revoca_el_token(client: TestClient, mcp_http: TestClient) -> None:
    ana = usuario("51111111")
    token = ana.post("/api/asistente/token").json()["token"]
    assert llamar(mcp_http, token, "consultar_saldo").status_code == 200
    ana.post("/api/auth/clave", json={"clave_actual": "clave-segura-1", "clave_nueva": "otra-clave-2"})
    assert llamar(mcp_http, token, "consultar_saldo").status_code == 401


def test_rls_aisla_aunque_la_consulta_no_filtre(client: TestClient, conn) -> None:
    usuario("61111111"), usuario("62222222")
    ids = [r["id"] for r in conn.execute("SELECT id FROM usuarios ORDER BY cedula").fetchall()]
    assert conn.execute("SELECT count(*) AS n FROM movimientos").fetchone()["n"] == 60

    # No WHERE clause on purpose: row-level security alone must hide the other user's rows.
    filas = consultar_como_usuario(str(ids[0]), text("SELECT DISTINCT usuario_id FROM movimientos"))
    assert [f["usuario_id"] for f in filas] == [ids[0]]

    filas = consultar_como_usuario(str(ids[0]), text("SELECT DISTINCT usuario_id FROM tarjetas"))
    assert [f["usuario_id"] for f in filas] == [ids[0]]
    for i in ids:
        conn.execute("INSERT INTO creditos (usuario_id, monto, plazo_meses, cuota) VALUES (%s, 2000000, 12, 183000)", (i,))
    filas = consultar_como_usuario(str(ids[0]), text("SELECT DISTINCT usuario_id FROM creditos"))
    assert [f["usuario_id"] for f in filas] == [ids[0]]
    for prohibida in ("DELETE FROM movimientos RETURNING id", "SELECT clave_hash FROM usuarios"):
        with pytest.raises(ProgrammingError) as error:
            consultar_como_usuario(str(ids[0]), text(prohibida))
        assert isinstance(error.value.orig, psycopg.errors.InsufficientPrivilege)
    # The pooled connections go back with their normal role, not mcp_lector.
    with Session(engine()) as s:
        assert s.scalar(text("SELECT current_user")) != "mcp_lector"
        assert s.scalar(text("SELECT current_setting('app.usuario_id', true)")) in (None, "")
    # The role switch is transaction-local: the connection is back to its normal role afterwards.
    assert conn.execute("SELECT count(*) AS n FROM movimientos").fetchone()["n"] == 60
