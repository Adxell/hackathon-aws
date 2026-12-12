"""Pure tool/RPC formatting and validation logic shared by the LiveKit agent and tests."""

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


def build_step_completed_instruction(repo: GuidesRepository, proceso: str, paso: int) -> str:
    next_step = repo.get_step_payload(proceso, paso + 1)
    if next_step:
        privacy_hint = ""
        if any(word in next_step["elemento"] for word in ("clave", "codigo")):
            privacy_hint = " Recuérdale que no diga ni escriba su clave o código en voz alta."
        return (
            f"La persona completó el paso {paso} de '{proceso}'. "
            f"Felicítala en una frase corta y llama inmediatamente a guiar_paso('{proceso}', {paso + 1}) "
            f"para guiar el siguiente paso.{privacy_hint}"
        )

    guide = repo.get_guide(proceso)
    nombre = guide["nombre"] if guide else proceso
    return (
        f"La persona completó el último paso ({paso}) de '{nombre}'. "
        "Confírmale con calidez que terminó el trámite y pregunta si necesita ayuda con algo más."
    )


def build_outside_action_instruction(repo: GuidesRepository, proceso: str, paso: int) -> str:
    current = repo.get_step_payload(proceso, paso)
    if not current:
        return "La persona tocó otro lugar de la página. Pregúntale con calma si necesita ayuda."
    return (
        f"La persona tocó fuera del elemento resaltado en el paso {paso} de '{proceso}'. "
        f"Reoriéntala con mucha paciencia en máximo 2 frases diciendo dónde está el cuadro que brilla: "
        f"'{current['texto']}'."
    )


def build_step_help_instruction(repo: GuidesRepository, tipo: str, proceso: str, paso: int) -> str:
    current = repo.get_step_payload(proceso, paso)
    if not current:
        return "Pregunta a la persona qué paso necesita que le repitas."
    if tipo == "mas_facil":
        return (
            f"La persona pidió una explicación más fácil del paso {paso}: '{current['texto']}'. "
            "Explícalo con palabras aún más simples y cotidianas en 2 frases cortas."
        )
    return (
        f"La persona pidió repetir el paso {paso}. "
        f"Repite despacio y con claridad: '{current['texto']}'."
    )
