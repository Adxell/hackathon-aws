-- Fictional credit cards; only the last 4 digits are stored, never a full card number.
CREATE TABLE tarjetas (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nombre     text NOT NULL CHECK (char_length(nombre) BETWEEN 1 AND 40),
    ultimos4   char(4) NOT NULL CHECK (ultimos4 ~ '^[0-9]{4}$'),
    cupo       bigint NOT NULL CHECK (cupo > 0),
    usado      bigint NOT NULL CHECK (usado >= 0 AND usado <= cupo),
    dia_corte  smallint NOT NULL CHECK (dia_corte BETWEEN 1 AND 28)
);
CREATE INDEX tarjetas_usuario ON tarjetas (usuario_id, id);

GRANT SELECT, INSERT, DELETE ON tarjetas TO app_api;
GRANT SELECT ON tarjetas TO mcp_lector;

ALTER TABLE tarjetas ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_api_todo ON tarjetas TO app_api USING (true) WITH CHECK (true);
CREATE POLICY mcp_lector_propias ON tarjetas FOR SELECT TO mcp_lector
    USING (usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid);
