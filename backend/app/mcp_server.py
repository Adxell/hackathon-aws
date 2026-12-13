"""Read-only MCP server for the voice assistant: the signed-in user's own movimientos, tarjetas and créditos only.

Auth: Bearer token from POST /api/asistente/token (audience banco-puente-mcp, 30 min).
Isolation: every query runs as the SELECT-only role mcp_lector with row-level security
scoped to the token's user, so the assistant cannot read anyone else's data or write anything.
"""

import os
import uuid
from datetime import date, timedelta

from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from sqlalchemy import Executable, func, select, text
from sqlalchemy.engine import RowMapping
from sqlalchemy.orm import Session

from app.core.db import engine
from app.core.modelos import Credito, Movimiento, Tarjeta
from app.core.security import MCP_SCOPE, read_mcp_token
from app.dominios.auth import queries as usuarios
from app.dominios.movimientos.queries import suma


class VerificadorToken:
    async def verify_token(self, token: str) -> AccessToken | None:
        claims = read_mcp_token(token)
        if not claims or claims.get("scope") != MCP_SCOPE:
            return None
        # A password change bumps clave_version and revokes assistant tokens too.
        with Session(engine()) as session:
            usuario = usuarios.por_id(session, claims["sub"])
            if not usuario or usuario.clave_version != claims.get("cv"):
                return None
        return AccessToken(
            token=token,
            client_id="asistente-voz",
            scopes=[MCP_SCOPE],
            expires_at=claims["exp"],
            subject=claims["sub"],
        )


def consultar_como_usuario(usuario_id: str, stmt: Executable) -> list[RowMapping]:
    """Runs a read as mcp_lector with RLS bound to usuario_id. SET LOCAL lasts only for this
    transaction, and closing the session rolls it back, so the pooled connection goes back clean."""
    with Session(engine()) as session:
        session.execute(text("SET LOCAL ROLE mcp_lector"))
        session.execute(select(func.set_config("app.usuario_id", usuario_id, True)))
        return list(session.execute(stmt).mappings())


def _usuario() -> str:
    token = get_access_token()
    if token is None or not token.subject:  # RequireAuthMiddleware already blocks this; belt and braces.
        raise PermissionError("Sin sesión")
    return token.subject


def _propios(modelo):
    """Belt and braces next to RLS: every tool query also filters by the token's user."""
    return modelo.usuario_id == uuid.UUID(_usuario())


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
        select(suma(func.coalesce(func.sum(Movimiento.monto), 0)).label("saldo"), func.count().label("movimientos")).where(_propios(Movimiento)),
    )[0]
    return {"saldo_cop": fila["saldo"], "movimientos": fila["movimientos"]}


@mcp.tool()
def listar_movimientos(limite: int = 5, categoria: str | None = None) -> list[dict]:
    """Últimos movimientos de la persona conectada, del más reciente al más antiguo.

    Args:
        limite: cuántos movimientos devolver (1 a 20).
        categoria: opcional, por ejemplo Mercado, Servicios, Comida, Transporte, Ingresos.
    """
    stmt = select(Movimiento.fecha, Movimiento.descripcion, Movimiento.categoria, Movimiento.monto).where(_propios(Movimiento))
    if categoria:
        stmt = stmt.where(func.lower(Movimiento.categoria) == categoria.lower())
    stmt = stmt.order_by(Movimiento.fecha.desc(), Movimiento.id.desc()).limit(max(1, min(limite, 20)))
    return [
        {"fecha": f["fecha"].isoformat(), "descripcion": f["descripcion"], "categoria": f["categoria"], "monto_cop": f["monto"]}
        for f in consultar_como_usuario(_usuario(), stmt)
    ]


@mcp.tool()
def resumen_por_categoria(dias: int = 30) -> list[dict]:
    """Total gastado o recibido por categoría en los últimos días (gastos en negativo).

    Args:
        dias: ventana de días hacia atrás (1 a 90).
    """
    desde = date.today() - timedelta(days=max(1, min(dias, 90)))
    total = suma(func.sum(Movimiento.monto)).label("total")
    stmt = (
        select(Movimiento.categoria, total, func.count().label("cantidad"))
        .where(_propios(Movimiento), Movimiento.fecha >= desde)
        .group_by(Movimiento.categoria)
        .order_by(total)
    )
    return [{"categoria": f["categoria"], "total_cop": f["total"], "cantidad": f["cantidad"]} for f in consultar_como_usuario(_usuario(), stmt)]


@mcp.tool()
def listar_tarjetas() -> list[dict]:
    """Tarjetas de crédito de la persona conectada: nombre, últimos 4 dígitos, cupo, usado, disponible y día de corte."""
    stmt = select(Tarjeta.nombre, Tarjeta.ultimos4, Tarjeta.cupo, Tarjeta.usado, Tarjeta.dia_corte).where(_propios(Tarjeta)).order_by(Tarjeta.id)
    return [
        {
            "nombre": f["nombre"],
            "terminada_en": f["ultimos4"],
            "cupo_cop": f["cupo"],
            "usado_cop": f["usado"],
            "disponible_cop": f["cupo"] - f["usado"],
            "dia_corte": f["dia_corte"],
        }
        for f in consultar_como_usuario(_usuario(), stmt)
    ]


@mcp.tool()
def listar_creditos() -> list[dict]:
    """Créditos de libre inversión de la persona conectada: monto, plazo en meses, cuota mensual y fecha de solicitud."""
    stmt = select(Credito.monto, Credito.plazo_meses, Credito.cuota, Credito.creado_en).where(_propios(Credito)).order_by(Credito.id)
    return [
        {"monto_cop": f["monto"], "plazo_meses": f["plazo_meses"], "cuota_mensual_cop": f["cuota"], "solicitado_el": f["creado_en"].isoformat()}
        for f in consultar_como_usuario(_usuario(), stmt)
    ]


# Bearer-token auth only (no cookies), so DNS-rebinding protection adds nothing behind API Gateway's Host.
mcp_app = mcp.streamable_http_app(
    streamable_http_path="/",
    stateless_http=True,
    json_response=True,
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
)
