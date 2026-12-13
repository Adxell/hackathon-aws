CREATE TABLE IF NOT EXISTS usuarios (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cedula        text NOT NULL UNIQUE CHECK (cedula ~ '^[0-9]{6,10}$'),
    nombre        text NOT NULL CHECK (char_length(nombre) BETWEEN 2 AND 80),
    clave_hash    text NOT NULL,
    clave_version integer NOT NULL DEFAULT 1,
    creado_en     timestamptz NOT NULL DEFAULT now()
);

-- API role logs in with an IAM auth token (rds_iam only exists on RDS, so local/test Postgres skips it).
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_api') THEN
        CREATE ROLE app_api LOGIN;
    END IF;
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'rds_iam') THEN
        GRANT rds_iam TO app_api;
    END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE ON usuarios TO app_api;
