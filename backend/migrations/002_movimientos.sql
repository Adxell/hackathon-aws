-- Demo transactions; each row belongs to exactly one usuario.
CREATE TABLE movimientos (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id  uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    fecha       date NOT NULL,
    descripcion text NOT NULL CHECK (char_length(descripcion) BETWEEN 1 AND 80),
    categoria   text NOT NULL CHECK (char_length(categoria) BETWEEN 1 AND 40),
    monto       bigint NOT NULL CHECK (monto <> 0)  -- COP pesos; negative = gasto
);
CREATE INDEX movimientos_usuario_fecha ON movimientos (usuario_id, fecha DESC, id DESC);

GRANT SELECT, INSERT, DELETE ON movimientos TO app_api;
