import os

import pytest

if not os.environ.get("DATABASE_URL"):
    pytest.exit("Set DATABASE_URL to a disposable Postgres (see README › Backend).", returncode=2)
os.environ.setdefault("JWT_SECRET", "test-secret-" + "x" * 32)

from fastapi.testclient import TestClient  # noqa: E402

from app import migrate  # noqa: E402
from app.core import db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _schema() -> None:
    with db.connect() as conn:
        migrate.run(conn)


@pytest.fixture
def conn():
    with db.connect() as c:
        c.execute("TRUNCATE usuarios, limites CASCADE")
        yield c


@pytest.fixture
def client(conn) -> TestClient:
    # https base URL so the Secure session cookie is sent back like in a browser.
    return TestClient(app, base_url="https://testserver")
