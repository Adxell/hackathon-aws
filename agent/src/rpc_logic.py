"""Pure tool/RPC formatting, instant speech builders, and validation logic."""

from __future__ import annotations

import json
from typing import Any

from .guides_repo import GuidesRepository

ALLOWED_ROUTES = frozenset(
    {
        "/",
        "/login",
        "/registro",
        "/tarjetas/solicitar",
        "/creditos/solicitar",
        "/certificados",
    }
)


def validate_route(ruta: str) -> str | None:
    cleaned = ruta.strip()
    return cleaned if cleaned in ALLOWED_ROUTES else None


def build_requirements_result(repo: GuidesRepository, producto: str) -> dict[str, Any] | str:
    guide = repo.get_guide(producto)
    if not guide:
        available = ", ".join(item["producto"] for item in repo.list_processes())
        return f"No encontré el producto '{producto}'. Procesos disponibles: {available}."

    return {
        "producto": guide["producto"],
        "nombre": guide["nombre"],
        "descripcion_simple": guide["descripcion_simple"],
        "requisitos": guide["requisitos"],
        "costo": guide["costo"],
        "total_pasos": len(guide.get("pasos", [])),
    }


def parse_client_step_event(raw_payload: str) -> dict[str, Any] | None:
    """Strictly keeps only {proceso, paso} (+ optional tipo), discarding any unexpected fields."""
    try:
        data = json.loads(raw_payload)
    except (TypeError, json.JSONDecodeError):
        return None

    if not isinstance(data, dict):
        return None

    proceso = data.get("proceso")
    paso = data.get("paso")
    if not isinstance(proceso, str) or not proceso.strip():
        return None
    if not isinstance(paso, int) or isinstance(paso, bool) or paso < 1:
        return None

    event: dict[str, Any] = {"proceso": proceso.strip(), "paso": paso}
    tipo = data.get("tipo")
    if tipo in ("repetir", "mas_facil"):
        event["tipo"] = tipo
    return event


def build_step_completed_speech(
    repo: GuidesRepository,
    proceso: str,
    paso: int,
    rpc_result: str = "ok",
) -> str:
    """Builds an instant deterministic spoken response so advancing steps needs zero extra LLM round-trips."""
    next_step = repo.get_step_payload(proceso, paso + 1)
    if next_step:
        if rpc_result == "otra_pagina":
            return (
                f"¡Muy bien! Para el paso {next_step['paso']}, toca el botón Ir a esta página "
                "en el panel derecho."
            )
        privacy_hint = ""
        if any(word in next_step["elemento"] for word in ("clave", "codigo")):
            privacy_hint = " Recuerda nunca decirlo en voz alta."
        return f"¡Muy bien! Paso {next_step['paso']}: {next_step['texto']}{privacy_hint}"

    guide = repo.get_guide(proceso)
    nombre = guide["nombre"] if guide else proceso
    return f"¡Excelente! Terminaste todos los pasos de {nombre}. ¿Necesitas ayuda con algo más?"


def build_outside_action_speech(repo: GuidesRepository, proceso: str, paso: int) -> str:
    current = repo.get_step_payload(proceso, paso)
    if not current:
        return "Tranquilo, dime en qué paso necesitas ayuda."
    return f"Casi. Busca el cuadro que brilla en amarillo: {current['texto']}"


def build_repeat_speech(repo: GuidesRepository, proceso: str, paso: int) -> str:
    current = repo.get_step_payload(proceso, paso)
    if not current:
        return "Dime qué trámite quieres que te repita."
    return f"Te repito el paso {paso}: {current['texto']}"


def build_simpler_help_prompt(repo: GuidesRepository, proceso: str, paso: int) -> tuple[str, str]:
    """Returns (user_input, instructions) so Gemini always receives a trailing user turn."""
    current = repo.get_step_payload(proceso, paso)
    if not current:
        return (
            "No entendí el paso actual, explícamelo más fácil.",
            "Pregunta con calma qué parte necesita que le expliques más fácil en una frase.",
        )
    return (
        f"No entendí bien el paso {paso}. ¿Me lo explicas más fácil?",
        f"Explica con palabras muy cotidianas y en 2 frases cortas este paso: '{current['texto']}'. "
        "No llames ninguna herramienta.",
    )
