from datetime import date

from fastapi.testclient import TestClient

from app import migrate

NUEVO = {"cedula": "10234567", "nombre": "Ana Prueba", "clave": "clave-segura-1"}


def registrar(client: TestClient) -> None:
    assert client.post("/api/auth/registro", json=NUEVO).status_code == 201


def test_registro_crea_sesion_y_guarda_hash(client: TestClient, conn) -> None:
    res = client.post("/api/auth/registro", json=NUEVO)
    assert res.status_code == 201
    assert res.json()["cedula"] == NUEVO["cedula"]

    cookie = res.headers["set-cookie"].lower()
    for flag in ("httponly", "secure", "path=/api", "samesite=lax"):
        assert flag in cookie

    yo = client.get("/api/yo").json()
    assert yo["nombre"] == "Ana Prueba" and yo["creado_en"].startswith(str(date.today().year))
    stored = conn.execute("SELECT clave_hash FROM usuarios").fetchone()["clave_hash"]
    assert stored.startswith("$argon2id$") and NUEVO["clave"] not in stored


def test_registro_duplicado_y_validaciones(client: TestClient) -> None:
    registrar(client)
    assert client.post("/api/auth/registro", json=NUEVO).status_code == 409
    assert client.post("/api/auth/registro", json={**NUEVO, "cedula": "12ab"}).status_code == 422
    assert client.post("/api/auth/registro", json={**NUEVO, "cedula": "999999", "clave": "corta"}).status_code == 422


def test_ingresar(client: TestClient) -> None:
    registrar(client)
    client.cookies.clear()
    assert client.post("/api/auth/ingresar", json={"cedula": NUEVO["cedula"], "clave": "otra-clave"}).status_code == 401
    assert client.post("/api/auth/ingresar", json={"cedula": "55555555", "clave": "lo-que-sea"}).status_code == 401
    assert client.get("/api/yo").status_code == 401

    ok = client.post("/api/auth/ingresar", json={"cedula": NUEVO["cedula"], "clave": NUEVO["clave"]})
    assert ok.status_code == 200
    assert client.get("/api/yo").status_code == 200


def test_cambiar_clave_invalida_sesiones_anteriores(client: TestClient) -> None:
    registrar(client)
    sesion_vieja = client.cookies.get("bp_sesion")

    malo = client.post("/api/auth/clave", json={"clave_actual": "equivocada", "clave_nueva": "nueva-clave-2"})
    assert malo.status_code == 401

    ok = client.post("/api/auth/clave", json={"clave_actual": NUEVO["clave"], "clave_nueva": "nueva-clave-2"})
    assert ok.status_code == 200
    assert client.get("/api/yo").status_code == 200  # the reissued cookie keeps this session alive

    otro = TestClient(client.app, base_url="https://testserver", cookies={"bp_sesion": sesion_vieja})
    assert otro.get("/api/yo").status_code == 401

    client.cookies.clear()
    assert client.post("/api/auth/ingresar", json={"cedula": NUEVO["cedula"], "clave": NUEVO["clave"]}).status_code == 401
    assert client.post("/api/auth/ingresar", json={"cedula": NUEVO["cedula"], "clave": "nueva-clave-2"}).status_code == 200


def test_salir_y_token_manipulado(client: TestClient) -> None:
    registrar(client)
    assert client.post("/api/auth/salir").status_code == 204
    assert client.get("/api/yo").status_code == 401

    falso = TestClient(client.app, base_url="https://testserver", cookies={"bp_sesion": "eyJhbGciOiJub25lIn0.e30."})
    assert falso.get("/api/yo").status_code == 401


def test_migraciones_idempotentes(conn) -> None:
    assert migrate.run(conn) == []


def test_salud(client: TestClient) -> None:
    assert client.get("/api/salud").json() == {"ok": True}
