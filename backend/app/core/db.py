"""Postgres connection: DATABASE_URL locally/tests, IAM auth token inside Lambda (no stored DB password)."""

import os
from collections.abc import Iterator
from typing import Annotated

import psycopg
from fastapi import Depends
from psycopg.rows import dict_row

_conn: psycopg.Connection | None = None


def connect(user: str | None = None, password: str | None = None) -> psycopg.Connection:
    url = os.environ.get("DATABASE_URL")
    if url:
        return psycopg.connect(url, autocommit=True, row_factory=dict_row)

    host = os.environ["DB_HOST"]
    port = int(os.environ.get("DB_PORT", "5432"))
    user = user or os.environ["DB_USER"]
    if password is None:
        import boto3  # Provided by the Lambda runtime; signing is local, so no network/NAT is needed.

        password = boto3.client("rds", region_name=os.environ["AWS_REGION"]).generate_db_auth_token(
            DBHostname=host, Port=port, DBUsername=user
        )
    # shortcut: sslmode=require encrypts but skips CA verification; bundle the RDS CA for verify-full if this leaves a private VPC.
    return psycopg.connect(
        host=host,
        port=port,
        user=user,
        password=password,
        dbname=os.environ.get("DB_NAME", "banco"),
        sslmode="require",
        connect_timeout=10,
        autocommit=True,
        row_factory=dict_row,
    )


def get_conn() -> Iterator[psycopg.Connection]:
    """FastAPI dependency: one reused connection per Lambda instance, reopened if it dropped."""
    global _conn
    if _conn is None or _conn.closed or _conn.broken:
        try:
            _conn = connect()
        except psycopg.OperationalError:
            # First IAM-auth logins after the DB starts can exceed the timeout; one retry covers it.
            _conn = connect()
    yield _conn


Conn = Annotated[psycopg.Connection, Depends(get_conn)]
