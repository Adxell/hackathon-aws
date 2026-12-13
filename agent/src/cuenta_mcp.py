"""Per-user connection to the Banco Puente MCP server (read-only account data)."""

from __future__ import annotations

from collections.abc import Mapping

# Set by the token Lambda from the signed-in user's backend token; absent for anonymous visitors.
MCP_TOKEN_ATTRIBUTE = "bp.mcp_token"


def account_mcp_config(attributes: Mapping[str, str], url: str | None) -> tuple[str, dict[str, str]] | None:
    """Returns (url, headers) for this participant's MCP session, or None when there is no account."""
    token = (attributes.get(MCP_TOKEN_ATTRIBUTE) or "").strip()
    url = (url or "").strip()
    if not token or not url.startswith("https://"):
        return None
    return url, {"Authorization": f"Bearer {token}"}
