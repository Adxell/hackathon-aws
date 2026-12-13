import logging

from fastapi.testclient import TestClient

from app.main import app
from tests.test_movimientos import nuevo_cliente


def test_validacion_devuelve_campos_sin_valores(client: TestClient) -> None:
    r = client.post("/api/auth/ingresar", json={"cedula": "12ab", "clave": "secreta-123"})
    assert r.status_code == 422
    assert r.json() == {"detail": "Revisa los datos e inténtalo de nuevo.", "codigo": "datos_invalidos", "campos": ["cedula"]}
    assert "12ab" not in r.text and "secreta-123" not in r.text


def test_errores_de_negocio_tienen_codigo(client: TestClient) -> None:
    assert client.get("/api/yo").json() == {"detail": "Inicia sesión para continuar.", "codigo": "sin_sesion"}
    assert client.get("/api/no-existe").json()["codigo"] == "http_404"


def test_error_inesperado_responde_500_generico_sin_datos(caplog) -> None:
    def falla() -> None:
        raise ValueError("cedula 1000000001")  # a message that must not reach the response or the log

    app.add_api_route("/api/_prueba_falla", falla)
    try:
        with caplog.at_level(logging.ERROR, logger="banco_puente"):
            r = TestClient(app, raise_server_exceptions=False).get("/api/_prueba_falla")
    finally:
        app.router.routes.pop()
    assert r.status_code == 500 and r.json()["codigo"] == "error_interno"
    assert "1000000001" not in r.text and "1000000001" not in caplog.text
    assert "ValueError" in caplog.text


def test_ingresar_limita_intentos_por_cedula(client: TestClient) -> None:
    nuevo_cliente(app, "19111111")
    malo = {"cedula": "19111111", "clave": "no-es-la-clave"}
    for _ in range(5):
        assert client.post("/api/auth/ingresar", json=malo).status_code == 401
    bloqueado = client.post("/api/auth/ingresar", json={"cedula": "19111111", "clave": "clave-segura-1"})
    assert bloqueado.status_code == 429 and bloqueado.json()["codigo"] == "demasiadas_solicitudes"
    assert 1 <= int(bloqueado.headers["retry-after"]) <= 60
    # Another cédula keeps its own budget.
    assert client.post("/api/auth/ingresar", json={"cedula": "19222222", "clave": "x"}).status_code == 401


def test_escrituras_limitadas_por_usuario(client: TestClient, conn) -> None:
    ana = nuevo_cliente(app, "19333333")
    beto = nuevo_cliente(app, "19444444")
    for _ in range(10):
        assert ana.post("/api/movimientos/seed").status_code == 200
    assert ana.post("/api/movimientos/seed").status_code == 429
    assert ana.get("/api/tarjetas").status_code == 200  # reads use a separate, larger budget
    assert beto.post("/api/movimientos/seed").status_code == 200
    # Keys are hashed: no cédula or user id is stored in clear.
    claves = [r["clave"] for r in conn.execute("SELECT clave FROM limites").fetchall()]
    assert claves and all(len(c) == 64 and "19333333" not in c for c in claves)
