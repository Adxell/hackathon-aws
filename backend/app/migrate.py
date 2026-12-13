"""Applies migrations/*.sql once each, in order. Runs as its own Lambda (master user) or locally via CLI."""

import os
from pathlib import Path

import psycopg

from app.core.db import connect

MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / "migrations"


def run(conn: psycopg.Connection) -> list[str]:
    conn.execute(
        "CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())"
    )
    applied = {r["version"] for r in conn.execute("SELECT version FROM schema_migrations").fetchall()}
    done = []
    for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
        if path.name in applied:
            continue
        with conn.transaction():
            conn.execute(path.read_text(encoding="utf-8"))
            conn.execute("INSERT INTO schema_migrations (version) VALUES (%s)", (path.name,))
        done.append(path.name)
    return done


def handler(event: dict, context: object) -> dict:
    conn = connect(user=os.environ["DB_MASTER_USER"], password=os.environ["DB_MASTER_PASSWORD"])
    try:
        return {"aplicadas": run(conn)}
    finally:
        conn.close()


if __name__ == "__main__":
    with connect() as c:
        print({"aplicadas": run(c)})
