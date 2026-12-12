"""Loads Banco Puente guides from DynamoDB with short TTL cache or local guias.json."""

from __future__ import annotations

import json
import os
import time
from decimal import Decimal
from pathlib import Path
from typing import Any


def _normalize_value(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value == int(value) else float(value)
    if isinstance(value, list):
        return [_normalize_value(v) for v in value]
    if isinstance(value, dict):
        return {k: _normalize_value(v) for k, v in value.items()}
    return value


class GuidesRepository:
    """Single source of truth for Banco Puente guides backed by DynamoDB or a local JSON file."""

    def __init__(
        self,
        *,
        table_name: str = "Guias",
        region: str = "us-east-1",
        local_path: Path | None = None,
        dynamodb_resource: Any | None = None,
        cache_ttl_seconds: float = 60.0,
    ) -> None:
        self._table_name = table_name
        self._region = region
        self._local_path = local_path
        self._dynamodb = dynamodb_resource
        self._cache_ttl = cache_ttl_seconds
        self._cache: dict[str, dict[str, Any]] = {}
        self._cache_loaded_at = 0.0

    @classmethod
    def from_env(cls) -> "GuidesRepository":
        local_env = os.environ.get("GUIDES_LOCAL_PATH", "").strip()
        local_path = Path(local_env) if local_env else None
        return cls(
            table_name=os.environ.get("GUIDES_TABLE", "Guias"),
            region=os.environ.get("AWS_REGION", "us-east-1"),
            local_path=local_path,
        )

    def _is_cache_fresh(self) -> bool:
        return bool(self._cache) and (time.monotonic() - self._cache_loaded_at) < self._cache_ttl

    def _load_all(self) -> dict[str, dict[str, Any]]:
        if self._is_cache_fresh():
            return self._cache

        if self._local_path is not None:
            raw_items = json.loads(self._local_path.read_text(encoding="utf-8"))
        else:
            if self._dynamodb is None:
                import boto3

                self._dynamodb = boto3.resource("dynamodb", region_name=self._region)
            table = self._dynamodb.Table(self._table_name)
            response = table.scan()
            raw_items = response.get("Items", [])

        normalized = [_normalize_value(item) for item in raw_items]
        self._cache = {item["producto"]: item for item in normalized if "producto" in item}
        self._cache_loaded_at = time.monotonic()
        return self._cache

    def list_processes(self) -> list[dict[str, str]]:
        guides = self._load_all()
        return [
            {
                "producto": item["producto"],
                "nombre": item["nombre"],
                "descripcion_simple": item["descripcion_simple"],
            }
            for item in guides.values()
        ]

    def get_guide(self, producto: str) -> dict[str, Any] | None:
        key = producto.strip()
        if not key:
            return None
        return self._load_all().get(key)

    def get_step_payload(self, proceso: str, numero_paso: int) -> dict[str, Any] | None:
        guide = self.get_guide(proceso)
        if not guide:
            return None

        pasos = guide.get("pasos", [])
        match = next((p for p in pasos if int(p["n"]) == numero_paso), None)
        if not match:
            return None

        return {
            "proceso": guide["producto"],
            "paso": int(match["n"]),
            "total_pasos": len(pasos),
            "pagina": match["pagina"],
            "elemento": match["elemento"],
            "accion": match["accion"],
            "texto": match["texto"],
        }
