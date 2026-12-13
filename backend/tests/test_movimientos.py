import random
from datetime import date

from fastapi.testclient import TestClient

from app.dominios.creditos.schemas import calcular_cuota
from app.dominios.movimientos.datos_prueba import PRODUCTOS_TARJETA, SEED_SIZE, generar_movimientos, generar_tarjetas
from app.dominios.tarjetas.schemas import calcular_tarjeta


def nuevo_cliente(app, cedula: str) -> TestClient:
    c = TestClient(app, base_url="https://testserver")
    assert c.post("/api/auth/registro", json={"cedula": cedula, "nombre": "Usuario " + cedula, "clave": "clave-segura-1"}).status_code == 201
    return c


def todos(c: TestClient) -> list[dict]:
    """Walks every page of /api/movimientos, checking each page is newest first and pages do not overlap."""
    filas, cursor = [], None
    while True:
        pagina = c.get("/api/movimientos", params={"limite": 7, **({"cursor": cursor} if cursor else {})}).json()
        assert len(pagina["items"]) <= 7
        filas += pagina["items"]
        cursor = pagina["siguiente"]
        if cursor is None:
            break
    assert filas == sorted(filas, key=lambda m: (m["fecha"], m["id"]), reverse=True)
    assert len({m["id"] for m in filas}) == len(filas)
    return filas


def test_requiere_sesion(client: TestClient) -> None:
    assert client.get("/api/movimientos").status_code == 401
    assert client.post("/api/movimientos/seed").status_code == 401
    assert client.get("/api/tarjetas").status_code == 401


def test_seed_solo_afecta_al_usuario_actual(client: TestClient, conn) -> None:
    ana = nuevo_cliente(client.app, "11111111")
    beto = nuevo_cliente(client.app, "22222222")

    assert ana.get("/api/movimientos").json() == {"items": [], "siguiente": None}
    assert ana.post("/api/movimientos/seed").json()["movimientos"] == SEED_SIZE
    creados = todos(ana)
    assert len(creados) == SEED_SIZE

    beto.post("/api/movimientos/seed")
    assert {m["id"] for m in todos(beto)}.isdisjoint({m["id"] for m in creados})

    # Re-seeding replaces Ana's rows and leaves Beto's untouched.
    ana.post("/api/movimientos/seed")
    otra_vez = todos(ana)
    assert len(otra_vez) == SEED_SIZE and not {m["id"] for m in otra_vez} & {m["id"] for m in creados}
    total = conn.execute("SELECT count(*) AS n FROM movimientos").fetchone()["n"]
    assert total == 2 * SEED_SIZE


def test_generar_montos_y_fechas_validos() -> None:
    hoy = date(2026, 12, 13)
    filas = generar_movimientos(hoy, random.Random(7))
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
        for nombre, ultimos4, cupo, usado, dia in generar_tarjetas(random.Random(semilla)):
            assert (nombre, cupo) in PRODUCTOS_TARJETA
            assert len(ultimos4) == 4 and 0 < usado <= cupo * 0.7 and dia in (5, 15, 25)


def test_solicitar_tarjeta_la_guarda_sin_guardar_ingresos(client: TestClient, conn) -> None:
    pedido = {"ocupacion": "empleado", "ingresos": 1_850_000}
    assert client.post("/api/tarjetas/solicitar", json=pedido).status_code == 401

    ana = nuevo_cliente(client.app, "14111111")
    nueva = ana.post("/api/tarjetas/solicitar", json=pedido)
    assert nueva.status_code == 201
    t = nueva.json()
    assert (t["nombre"], t["cupo"], t["usado"], t["disponible"]) == ("Tarjeta Puente Clásica", 3_700_000, 0, 3_700_000)
    assert ana.get("/api/tarjetas").json() == [t]
    columnas = {r["column_name"] for r in conn.execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'tarjetas'").fetchall()}
    assert not {"ingresos", "ocupacion"} & columnas  # income only sizes the cupo

    for malo in ({"ocupacion": "empleado", "ingresos": 499_999}, {"ocupacion": "astronauta", "ingresos": 2_000_000}, {}):
        assert ana.post("/api/tarjetas/solicitar", json=malo).status_code == 422


def test_maximo_de_tarjetas(client: TestClient) -> None:
    ana = nuevo_cliente(client.app, "15111111")
    for _ in range(4):
        assert ana.post("/api/tarjetas/solicitar", json={"ocupacion": "pensionado", "ingresos": 9_000_000}).status_code == 201
    quinta = ana.post("/api/tarjetas/solicitar", json={"ocupacion": "pensionado", "ingresos": 9_000_000})
    assert quinta.status_code == 409 and "máximo de 4" in quinta.json()["detail"]


def test_solicitar_credito_lo_guarda_y_desembolsa(client: TestClient, conn) -> None:
    pedido = {"monto": 5_000_000, "plazo_meses": 24}
    assert client.post("/api/creditos/solicitar", json=pedido).status_code == 401
    assert client.get("/api/creditos").status_code == 401

    ana = nuevo_cliente(client.app, "16111111")
    beto = nuevo_cliente(client.app, "16222222")
    nuevo = ana.post("/api/creditos/solicitar", json={**pedido, "cuota": 1, "ingresos": 3_000_000})  # extra fields ignored
    assert nuevo.status_code == 201
    c = nuevo.json()
    assert (c["monto"], c["plazo_meses"], c["cuota"]) == (5_000_000, 24, 249_621)  # server computes the cuota
    assert ana.get("/api/creditos").json() == [c]
    assert beto.get("/api/creditos").json() == []
    desembolso = ana.get("/api/movimientos").json()["items"]
    assert [(m["descripcion"], m["categoria"], m["monto"]) for m in desembolso] == [
        ("Desembolso crédito de libre inversión", "Créditos", 5_000_000)
    ]
    columnas = {r["column_name"] for r in conn.execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'creditos'").fetchall()}
    assert "ingresos" not in columnas

    for malo in ({"monto": 999_999, "plazo_meses": 12}, {"monto": 50_000_001, "plazo_meses": 12},
                 {"monto": 2_000_000, "plazo_meses": 18}, {}):
        assert ana.post("/api/creditos/solicitar", json=malo).status_code == 422

    for _ in range(2):
        assert ana.post("/api/creditos/solicitar", json=pedido).status_code == 201
    cuarto = ana.post("/api/creditos/solicitar", json=pedido)
    assert cuarto.status_code == 409 and "máximo de 3" in cuarto.json()["detail"]


def test_calcular_cuota_coincide_con_el_simulador_web() -> None:
    # Values from web estimateMonthlyPayment (1.5% monthly): both sides must show the same cuota.
    assert calcular_cuota(5_000_000, 24) == 249_621
    assert calcular_cuota(1_000_000, 12) == 91_680
    assert calcular_cuota(50_000_000, 60) == 1_269_671


def test_calcular_tarjeta_limites() -> None:
    assert calcular_tarjeta(500_000) == ("Tarjeta Puente Clásica", 1_000_000)  # floor
    assert calcular_tarjeta(3_999_999) == ("Tarjeta Puente Clásica", 7_900_000)  # rounds down to 100k
    assert calcular_tarjeta(4_000_000) == ("Tarjeta Puente Oro", 8_000_000)
    assert calcular_tarjeta(50_000_000) == ("Tarjeta Puente Oro", 20_000_000)  # cap
