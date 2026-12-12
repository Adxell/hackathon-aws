"""AWS Lambda handler that mints short-lived LiveKit room tokens using SSM credentials."""

from __future__ import annotations

import json
import logging
import os
import uuid
from datetime import timedelta
from typing import Any

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)

_cached_credentials: tuple[str, str] | None = None


def _cors_headers() -> dict[str, str]:
    allowed_origin = os.environ.get("ALLOWED_ORIGIN", "*")
    return {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": allowed_origin,
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "POST,OPTIONS",
    }


def _get_livekit_credentials(ssm_client: Any | None = None) -> tuple[str, str]:
    global _cached_credentials
    if _cached_credentials is not None:
        return _cached_credentials

    if ssm_client is None:
        import boto3

        ssm_client = boto3.client("ssm")

    prefix = os.environ.get("SSM_KEY_PREFIX", "/banco/livekit").rstrip("/")
    api_key = ssm_client.get_parameter(Name=f"{prefix}/api_key", WithDecryption=True)["Parameter"][
        "Value"
    ]
    api_secret = ssm_client.get_parameter(Name=f"{prefix}/api_secret", WithDecryption=True)[
        "Parameter"
    ]["Value"]

    if not api_key or not api_secret:
        raise RuntimeError("Empty LiveKit credentials in SSM Parameter Store")

    _cached_credentials = (api_key, api_secret)
    return _cached_credentials


def _mint_livekit_jwt(api_key: str, api_secret: str, identity: str, room: str) -> str:
    from livekit import api

    return (
        api.AccessToken(api_key, api_secret)
        .with_identity(identity)
        .with_ttl(timedelta(minutes=30))
        .with_grants(
            api.VideoGrants(
                room_join=True,
                room=room,
                can_publish=True,
                can_subscribe=True,
                can_publish_data=True,
            )
        )
        .to_jwt()
    )


def handler(event: dict[str, Any], context: Any) -> dict[str, Any]:
    headers = _cors_headers()
    method = (
        event.get("requestContext", {}).get("http", {}).get("method")
        or event.get("httpMethod")
        or "POST"
    )
    if method == "OPTIONS":
        return {"statusCode": 204, "headers": headers, "body": ""}

    livekit_url = os.environ.get("LIVEKIT_URL", "").strip()
    if not livekit_url.startswith(("wss://", "ws://")):
        logger.error("LIVEKIT_URL is missing or invalid")
        return {
            "statusCode": 500,
            "headers": headers,
            "body": json.dumps({"error": "Servicio de voz no configurado."}),
        }

    try:
        api_key, api_secret = _get_livekit_credentials()
        identidad = f"usuario-{uuid.uuid4().hex[:8]}"
        sala = f"sala-{uuid.uuid4().hex[:8]}"
        token = _mint_livekit_jwt(api_key, api_secret, identity=identidad, room=sala)
    except Exception:
        logger.exception("Failed to mint LiveKit access token")
        return {
            "statusCode": 500,
            "headers": headers,
            "body": json.dumps({"error": "No fue posible iniciar la sesión de voz."}),
        }

    return {
        "statusCode": 200,
        "headers": headers,
        "body": json.dumps({"token": token, "sala": sala, "url": livekit_url}),
    }
