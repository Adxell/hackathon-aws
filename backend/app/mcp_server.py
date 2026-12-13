"""Read-only MCP server for the voice assistant: the signed-in user's own movimientos, tarjetas and créditos only.

Auth: Bearer token from POST /api/asistente/token (audience banco-puente-mcp, 30 min).
Isolation: every query runs as the SELECT-only role mcp_lector with row-level security
scoped to the token's user, so the assistant cannot read anyone else's data or write anything.
"""

import os
from datetime import date, timedelta

from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings

from app.core.db import get_conn
from app.core.security import MCP_SCOPE, read_mcp_token


def _conn():
    return next(get_conn())


class VerificadorToken:
    async def verify_token(self, token: str) -> AccessToken | None:
        claims = read_mcp_token(token)
        if not claims or claims.get("scope") != MCP_SCOPE:
            return None
        # A password change bumps clave_version and revokes assistant tokens too.
        row = _conn().execute("SELECT clave_version FROM usuarios WHERE id = %s", (claims["sub"],)).fetchone()
        if not row or row["clave_version"] != claims.get("cv"):
            return None
        return AccessToken(
            token=token,
            client_id="asistente-voz",
            scopes=[MCP_SCOPE],
            expires_at=claims["exp"],
            subject=claims["sub"],
        )


def consultar_como_usuario(usuario_id: str, sql: str, params: tuple = ()) -> list[dict]:
    """Runs a read query as mcp_lector with RLS bound to usuario_id; the role resets at commit."""
    conn = _conn()
    with conn.transaction():
        conn.execute("SET LOCAL ROLE mcp_lector")
        conn.execute("SELECT set_config('app.usuario_id', %s, true)", (usuario_id,))
        return conn.execute(sql, params).fetchall()


def _usuario() -> str:
    token = get_access_token()
    if token is None or not token.subject:  # RequireAuthMiddleware already blocks this; belt and braces.
        raise PermissionError("Sin sesión")
    return token.subject


mcp = MCPServer(
    name="banco-puente-movimientos",
    instructions="Consultas de solo lectura sobre la cuenta de ahorros de demostración de la persona conectada.",
    token_verifier=VerificadorToken(),
    auth=AuthSettings(
        issuer_url=os.environ.get("PUBLIC_BASE_URL", "https://localhost"),
        # Our own verifier checks the JWT audience; no OAuth discovery for this first-party client.
        resource_server_url=None,
        required_scopes=[MCP_SCOPE],
    ),
)


@mcp.tool()
def consultar_saldo() -> dict:
    """Saldo de prueba de la persona conectada (suma de sus movimientos) y cuántos movimientos tiene."""
    fila = consultar_como_usuario(
        _usuario(),
        "SELECT COALESCE(SUM(monto), 0)::bigint AS saldo, COUNT(*) AS movimientos FROM movimientos"
        " WHERE usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid",
    )[0]
    return {"saldo_cop": fila["saldo"], "movimientos": fila["movimientos"]}


@mcp.tool()
def listar_movimientos(limite: int = 5, categoria: str | None = None) -> list[dict]:
    """Últimos movimientos de la persona conectada, del más reciente al más antiguo.

    Args:
        limite: cuántos movimientos devolver (1 a 20).
        categoria: opcional, por ejemplo Mercado, Servicios, Comida, Transporte, Ingresos.
    """
    limite = max(1, min(limite, 20))
    filas = consultar_como_usuario(
        _usuario(),
        "SELECT fecha, descripcion, categoria, monto FROM movimientos"
        " WHERE usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid"
        " AND (%s::text IS NULL OR lower(categoria) = lower(%s))"
        " ORDER BY fecha DESC, id DESC LIMIT %s",
        (categoria, categoria, limite),
    )
    return [
        {"fecha": f["fecha"].isoformat(), "descripcion": f["descripcion"], "categoria": f["categoria"], "monto_cop": f["monto"]}
        for f in filas
    ]


@mcp.tool()
def resumen_por_categoria(dias: int = 30) -> list[dict]:
    """Total gastado o recibido por categoría en los últimos días (gastos en negativo).

    Args:
        dias: ventana de días hacia atrás (1 a 90).
    """
    desde = date.today() - timedelta(days=max(1, min(dias, 90)))
    filas = consultar_como_usuario(
        _usuario(),
        "SELECT categoria, SUM(monto)::bigint AS total, COUNT(*) AS cantidad FROM movimientos"
        " WHERE usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid AND fecha >= %s"
        " GROUP BY categoria ORDER BY SUM(monto)",
        (desde,),
    )
    return [{"categoria": f["categoria"], "total_cop": f["total"], "cantidad": f["cantidad"]} for f in filas]


@mcp.tool()
def listar_tarjetas() -> list[dict]:
    """Tarjetas de crédito de la persona conectada: nombre, últimos 4 dígitos, cupo, usado, disponible y día de corte."""
    filas = consultar_como_usuario(
        _usuario(),
        "SELECT nombre, ultimos4, cupo, usado, cupo - usado AS disponible, dia_corte FROM tarjetas"
        " WHERE usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid ORDER BY id",
    )
    return [
        {
            "nombre": f["nombre"],
            "terminada_en": f["ultimos4"],
            "cupo_cop": f["cupo"],
            "usado_cop": f["usado"],
            "disponible_cop": f["disponible"],
            "dia_corte": f["dia_corte"],
        }
        for f in filas
    ]


@mcp.tool()
def listar_creditos() -> list[dict]:
    """Créditos de libre inversión de la persona conectada: monto, plazo en meses, cuota mensual y fecha de solicitud."""
    filas = consultar_como_usuario(
        _usuario(),
        "SELECT monto, plazo_meses, cuota, creado_en FROM creditos"
        " WHERE usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid ORDER BY id",
    )
    return [
        {"monto_cop": f["monto"], "plazo_meses": f["plazo_meses"], "cuota_mensual_cop": f["cuota"], "solicitado_el": f["creado_en"].isoformat()}
        for f in filas
    ]


# Bearer-token auth only (no cookies), so DNS-rebinding protection adds nothing behind API Gateway's Host.
mcp_app = mcp.streamable_http_app(
    streamable_http_path="/",
    stateless_http=True,
    json_response=True,
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
)
