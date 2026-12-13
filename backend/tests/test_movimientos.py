import random
from datetime import date

from fastapi.testclient import TestClient

from app.movimientos import _PRODUCTOS_TARJETA, SEED_SIZE, _generar, _generar_tarjetas


def nuevo_cliente(app, cedula: str) -> TestClient:
    c = TestClient(app, base_url="https://testserver")
    assert c.post("/api/auth/registro", json={"cedula": cedula, "nombre": "Usuario " + cedula, "clave": "clave-segura-1"}).status_code == 201
    return c


def test_requiere_sesion(client: TestClient) -> None:
    assert client.get("/api/movimientos").status_code == 401
    assert client.post("/api/movimientos/seed").status_code == 401
    assert client.get("/api/tarjetas").status_code == 401


def test_seed_solo_afecta_al_usuario_actual(client: TestClient, conn) -> None:
    ana = nuevo_cliente(client.app, "11111111")
    beto = nuevo_cliente(client.app, "22222222")

    assert ana.get("/api/movimientos").json() == []
    creados = ana.post("/api/movimientos/seed").json()
    assert len(creados) == SEED_SIZE
    assert creados == sorted(creados, key=lambda m: (m["fecha"], m["id"]), reverse=True)

    beto.post("/api/movimientos/seed")
    assert {m["id"] for m in beto.get("/api/movimientos").json()}.isdisjoint({m["id"] for m in creados})

    # Re-seeding replaces Ana's rows and leaves Beto's untouched.
    otra_vez = ana.post("/api/movimientos/seed").json()
    assert len(otra_vez) == SEED_SIZE and not {m["id"] for m in otra_vez} & {m["id"] for m in creados}
    total = conn.execute("SELECT count(*) AS n FROM movimientos").fetchone()["n"]
    assert total == 2 * SEED_SIZE


def test_generar_montos_y_fechas_validos() -> None:
    hoy = date(2026, 12, 13)
    filas = _generar(hoy, random.Random(7))
    assert len(filas) == SEED_SIZE
    assert all(f[3] != 0 and f[3] % 100 == 0 for f in filas)
    assert all((hoy - f[0]).days in range(0, 60) for f in filas)
    assert sum(1 for f in filas if f[2] == "Ingresos") == 4


def test_seed_crea_tarjetas_solo_del_usuario(client: TestClient, conn) -> None:
    ana = nuevo_cliente(client.app, "13111111")
    beto = nuevo_cliente(client.app, "13222222")
    assert ana.get("/api/tarjetas").json() == []

    ana.post("/api/movimientos/seed")
    beto.post("/api/movimientos/seed")
    tarjetas = ana.get("/api/tarjetas").json()
    assert 1 <= len(tarjetas) <= 2
    for t in tarjetas:
        assert len(t["ultimos4"]) == 4 and t["ultimos4"].isdigit()
        assert 0 <= t["usado"] <= t["cupo"] and t["disponible"] == t["cupo"] - t["usado"]
    assert {t["id"] for t in tarjetas}.isdisjoint({t["id"] for t in beto.get("/api/tarjetas").json()})

    ana.post("/api/movimientos/seed")  # re-seed replaces, never accumulates
    n_ana = conn.execute(
        "SELECT count(*) AS n FROM tarjetas t JOIN usuarios u ON u.id = t.usuario_id WHERE u.cedula = '13111111'"
    ).fetchone()["n"]
    assert 1 <= n_ana <= 2


def test_generar_tarjetas_validas() -> None:
    for semilla in range(50):
        for nombre, ultimos4, cupo, usado, dia in _generar_tarjetas(random.Random(semilla)):
            assert (nombre, cupo) in _PRODUCTOS_TARJETA
            assert len(ultimos4) == 4 and 0 < usado <= cupo * 0.7 and dia in (5, 15, 25)
