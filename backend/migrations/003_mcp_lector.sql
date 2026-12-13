-- Read-only role for the MCP server. The API switches to it per request (SET LOCAL ROLE) and
-- row-level security limits it to the user in app.usuario_id, even if a query forgets its WHERE.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mcp_lector') THEN
        CREATE ROLE mcp_lector NOLOGIN;
    END IF;
END $$;

GRANT SELECT ON movimientos TO mcp_lector;
-- INHERIT FALSE: app_api can become mcp_lector but does not gain or lose anything by default.
GRANT mcp_lector TO app_api WITH INHERIT FALSE, SET TRUE;

ALTER TABLE movimientos ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_api_todo ON movimientos TO app_api USING (true) WITH CHECK (true);
CREATE POLICY mcp_lector_propios ON movimientos FOR SELECT TO mcp_lector
    USING (usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid);
