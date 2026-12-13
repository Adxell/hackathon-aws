from datetime import date, timedelta

from fastapi.testclient import TestClient

from tests.test_movimientos import nuevo_cliente


def _hoy_bogota(conn) -> date:
    return conn.execute("SELECT (now() AT TIME ZONE 'America/Bogota')::date AS d").fetchone()["d"]


def test_paginas_por_cursor(client: TestClient, conn) -> None:
    ana = nuevo_cliente(client.app, "17111111")
    ana.post("/api/movimientos/seed")

    primera = ana.get("/api/movimientos").json()
    assert len(primera["items"]) == 20 and primera["siguiente"]
    segunda = ana.get("/api/movimientos", params={"cursor": primera["siguiente"]}).json()
    assert len(segunda["items"]) == 10 and segunda["siguiente"] is None
    juntas = primera["items"] + segunda["items"]
    assert juntas == sorted(juntas, key=lambda m: (m["fecha"], m["id"]), reverse=True)
    assert len({m["id"] for m in juntas}) == 30

    # Exactly one full page: no cursor, so the web never asks for an empty page.
    exacta = ana.get("/api/movimientos", params={"limite": 30}).json()
    assert len(exacta["items"]) == 30 and exacta["siguiente"] is None

    # A cursor from Ana's list does not reveal Beto's rows: the query is always scoped to the session user.
    beto = nuevo_cliente(client.app, "17222222")
    assert beto.get("/api/movimientos", params={"cursor": primera["siguiente"]}).json()["items"] == []


def test_parametros_invalidos_no_revelan_valores(client: TestClient) -> None:
    ana = nuevo_cliente(client.app, "17333333")
    for params in ({"cursor": "x"}, {"cursor": "2026-13-40_5"}, {"limite": 0}, {"limite": 51}):
        r = ana.get("/api/movimientos", params=params)
        assert r.status_code == 422
        assert r.json()["codigo"] == "datos_invalidos" and "2026-13-40" not in r.text


def test_resumen_suma_en_el_servidor(client: TestClient, conn) -> None:
    ana = nuevo_cliente(client.app, "18111111")
    hoy = _hoy_bogota(conn)
    usuario_id = conn.execute("SELECT id FROM usuarios WHERE cedula = '18111111'").fetchone()["id"]
    filas = [
        (hoy, "Nómina", "Ingresos", 1_000_000),
        (hoy - timedelta(days=2), "Mercado", "Mercado", -300_000),
        (hoy - timedelta(days=3), "Bus", "Transporte", -100_000),
        (hoy - timedelta(days=29), "Cena", "Comida", -100_000),
        (hoy - timedelta(days=30), "Vieja", "Comida", -50_000),  # outside the 30-day window
    ]
    for f in filas:
        conn.execute("INSERT INTO movimientos (usuario_id, fecha, descripcion, categoria, monto) VALUES (%s, %s, %s, %s, %s)", (usuario_id, *f))

    r = ana.get("/api/movimientos/resumen").json()
    assert (r["saldo"], r["ingresos"], r["gastos"]) == (450_000, 1_000_000, 500_000)
    assert r["por_categoria"] == [
        {"categoria": "Mercado", "total": 300_000, "porcentaje": 60},
        {"categoria": "Comida", "total": 100_000, "porcentaje": 20},
        {"categoria": "Transporte", "total": 100_000, "porcentaje": 20},
    ]
    vacio = nuevo_cliente(client.app, "18222222").get("/api/movimientos/resumen").json()
    assert vacio == {"saldo": 0, "ingresos": 0, "gastos": 0, "por_categoria": []}
