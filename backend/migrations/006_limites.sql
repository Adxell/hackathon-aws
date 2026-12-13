-- Fixed-window request counters for rate limiting, shared by every Lambda instance.
-- clave is a SHA-256 of "<bucket>:<who>", so no cédula or user id is stored in clear.
CREATE TABLE limites (
    clave   text NOT NULL,
    ventana timestamptz NOT NULL,
    n       integer NOT NULL DEFAULT 1,
    PRIMARY KEY (clave, ventana)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON limites TO app_api;
