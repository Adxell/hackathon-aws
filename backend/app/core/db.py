"""Postgres access: SQLAlchemy engine and one session per request.

Locally and in tests DATABASE_URL is used; inside Lambda every new pooled connection signs a fresh
IAM auth token (valid 15 min to connect), so no database password is stored anywhere.
"""

import os
from collections.abc import Iterator
from functools import cache
from typing import Annotated, Any

import psycopg
from fastapi import Depends
from psycopg.rows import dict_row
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session


def _parametros(user: str | None = None, password: str | None = None) -> dict[str, Any]:
    url = os.environ.get("DATABASE_URL")
    if url:
        return {"conninfo": url}
    host = os.environ["DB_HOST"]
    port = int(os.environ.get("DB_PORT", "5432"))
    user = user or os.environ["DB_USER"]
    if password is None:
        import boto3  # Provided by the Lambda runtime; signing is local, so no network/NAT is needed.

        password = boto3.client("rds", region_name=os.environ["AWS_REGION"]).generate_db_auth_token(
            DBHostname=host, Port=port, DBUsername=user
        )
    # shortcut: sslmode=require encrypts but skips CA verification; bundle the RDS CA for verify-full if this leaves a private VPC.
    return {
        "host": host,
        "port": port,
        "user": user,
        "password": password,
        "dbname": os.environ.get("DB_NAME", "banco"),
        "sslmode": "require",
        "connect_timeout": 10,
    }


def connect(user: str | None = None, password: str | None = None) -> psycopg.Connection:
    """Plain autocommit psycopg connection with dict rows, for migrations and test fixtures."""
    return psycopg.connect(**_parametros(user, password), autocommit=True, row_factory=dict_row)


def _nueva_conexion() -> psycopg.Connection:
    try:
        return psycopg.connect(**_parametros())
    except psycopg.OperationalError:
        # First IAM-auth logins after the DB starts can exceed the timeout; one retry covers it.
        return psycopg.connect(**_parametros())


@cache
def engine() -> Engine:
    """Created on first use, so tests and the Lambda can set the environment before importing."""
    return create_engine(
        "postgresql+psycopg://",
        creator=_nueva_conexion,
        # One Lambda instance serves one request at a time: a tiny pool is enough and keeps RDS connections low.
        pool_size=2,
        max_overflow=2,
        # A frozen Lambda can come back with dead sockets; ping before reuse and recycle old connections.
        pool_pre_ping=True,
        pool_recycle=300,
    )


def get_session() -> Iterator[Session]:
    """FastAPI dependency: one session per request. Routes commit explicitly; anything left
    uncommitted (an error, a read) is rolled back when the session closes."""
    # expire_on_commit=False: objects stay readable after commit, e.g. to build the response.
    with Session(engine(), expire_on_commit=False) as session:
        yield session


Sesion = Annotated[Session, Depends(get_session)]
