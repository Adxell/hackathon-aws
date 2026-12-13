"""Minimal local-only HTTP server minting LiveKit room tokens from .env for localhost testing."""

from __future__ import annotations

import json
import os
import uuid
from datetime import timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Any


def build_token_response(
    *,
    api_key: str,
    api_secret: str,
    livekit_url: str,
    jwt_builder: Any | None = None,
) -> dict[str, str]:
    if not api_key or not api_secret or not livekit_url.startswith(("wss://", "ws://")):
        raise RuntimeError("Configure LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET in .env")

    identity = f"usuario-{uuid.uuid4().hex[:8]}"
    room = f"sala-{uuid.uuid4().hex[:8]}"

    if jwt_builder is not None:
        token = jwt_builder(api_key, api_secret, identity, room)
    else:
        from livekit import api

        token = (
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

    return {"token": token, "sala": room, "url": livekit_url}


class _TokenRequestHandler(BaseHTTPRequestHandler):
    def _send_cors_headers(self) -> None:
        origin = os.environ.get("ALLOWED_ORIGIN", "*")
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._send_cors_headers()
        self.end_headers()

    def do_POST(self) -> None:  # noqa: N802
        if self.path.rstrip("/") != "/token":
            self.send_response(404)
            self._send_cors_headers()
            self.end_headers()
            return

        try:
            payload = build_token_response(
                api_key=os.environ.get("LIVEKIT_API_KEY", "").strip(),
                api_secret=os.environ.get("LIVEKIT_API_SECRET", "").strip(),
                livekit_url=os.environ.get("LIVEKIT_URL", "").strip(),
            )
            body = json.dumps(payload).encode("utf-8")
            self.send_response(200)
        except Exception:
            body = json.dumps({"error": "Revisa LIVEKIT_URL, LIVEKIT_API_KEY y LIVEKIT_API_SECRET."}).encode("utf-8")
            self.send_response(500)

        self._send_cors_headers()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main() -> None:
    from dotenv import load_dotenv

    load_dotenv()
    host = os.environ.get("TOKEN_SERVER_HOST", "0.0.0.0")
    port = int(os.environ.get("TOKEN_SERVER_PORT", "8787"))
    # shortcut: single-threaded stdlib HTTPServer, local dev only (use API Gateway + Lambda in prod).
    server = HTTPServer((host, port), _TokenRequestHandler)
    print(f"Local LiveKit token server listening on http://localhost:{port}/token")
    server.serve_forever()


if __name__ == "__main__":
    main()
