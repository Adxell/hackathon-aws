-- Fictional personal loans (crédito de libre inversión). Income is never stored.
CREATE TABLE creditos (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id   uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    monto        bigint NOT NULL CHECK (monto BETWEEN 1000000 AND 50000000),
    plazo_meses  smallint NOT NULL CHECK (plazo_meses IN (12, 24, 36, 48, 60)),
    cuota        bigint NOT NULL CHECK (cuota > 0),
    creado_en    date NOT NULL DEFAULT (now() AT TIME ZONE 'America/Bogota')::date
);
CREATE INDEX creditos_usuario ON creditos (usuario_id, id);

GRANT SELECT, INSERT ON creditos TO app_api;
GRANT SELECT ON creditos TO mcp_lector;

ALTER TABLE creditos ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_api_todo ON creditos TO app_api USING (true) WITH CHECK (true);
CREATE POLICY mcp_lector_propias ON creditos FOR SELECT TO mcp_lector
    USING (usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid);
