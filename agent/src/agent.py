"""LiveKit voice agent definition and function tools for Asistente Puente."""

from __future__ import annotations

import json
import logging
from typing import Any

from livekit.agents import Agent, RunContext, function_tool

from .guides_repo import GuidesRepository
from .prompts import SYSTEM_INSTRUCTIONS
from .rpc_logic import build_requirements_result, validate_route

logger = logging.getLogger(__name__)


def find_user_identity(room: Any) -> str | None:
    participants = getattr(room, "remote_participants", None)
    if not participants:
        return None
    return next(iter(participants), None)


async def send_guide_step_rpc(room: Any, payload: dict[str, Any]) -> str:
    """Sends the `guiar_paso` RPC payload to the connected user participant."""
    usuario = find_user_identity(room)
    if not usuario:
        return "sin_usuario"
    try:
        return await room.local_participant.perform_rpc(
            destination_identity=usuario,
            method="guiar_paso",
            payload=json.dumps(payload, ensure_ascii=False),
            response_timeout=8.0,
        )
    except Exception:
        logger.exception("RPC guiar_paso failed for %s step %s", payload.get("proceso"), payload.get("paso"))
        return "error"


class AsistenteBanco(Agent):
    """Guides Banco Puente users step-by-step via voice, chat, and LiveKit RPC."""

    def __init__(self, room: Any, repo: GuidesRepository) -> None:
        super().__init__(instructions=SYSTEM_INSTRUCTIONS)
        self.room = room
        self.repo = repo

    @function_tool()
    async def listar_procesos(self, ctx: RunContext) -> list[dict[str, str]]:
        """Devuelve la lista de procesos y productos disponibles en Banco Puente."""
        return self.repo.list_processes()

    @function_tool()
    async def consultar_requisitos(self, ctx: RunContext, producto: str) -> dict[str, Any] | str:
        """Devuelve los requisitos oficiales, costo y descripción de un producto desde DynamoDB."""
        return build_requirements_result(self.repo, producto)

    @function_tool()
    async def guiar_paso(self, ctx: RunContext, proceso: str, numero_paso: int) -> str:
        """Resalta en la página del banco el elemento correspondiente al paso indicado."""
        payload = self.repo.get_step_payload(proceso, numero_paso)
        if not payload:
            return (
                f"No existe el paso {numero_paso} para '{proceso}'. "
                "Usa listar_procesos o consultar_requisitos para verificar."
            )

        result = await send_guide_step_rpc(self.room, payload)
        if result == "sin_usuario":
            return "No hay ningún usuario conectado en la sala todavía."
        if result == "error":
            return f"No pude resaltar en pantalla, pero indica en una frase: {payload['texto']}"
        if result == "otra_pagina":
            return (
                f"La persona está en otra página; apareció el botón para ir a {payload['pagina']}. "
                "Invítala en una frase corta a tocar 'Ir a esta página' o pregúntale si la llevas tú."
            )
        if result == "no_encontrado":
            return (
                f"El elemento '{payload['elemento']}' aún no aparece en pantalla. "
                "Pide en una frase completar el paso anterior."
            )
        return (
            f"OK. Resaltado paso {payload['paso']} de {payload['total_pasos']} ({proceso}): "
            f"{payload['texto']}. Di solo esa instrucción en una frase corta."
        )

    @function_tool()
    async def ir_a_pagina(self, ctx: RunContext, ruta: str) -> str:
        """Navega a una página interna de Banco Puente únicamente cuando la persona lo solicita."""
        valid = validate_route(ruta)
        if not valid:
            return f"La ruta '{ruta}' no es una página válida de Banco Puente."

        usuario = find_user_identity(self.room)
        if not usuario:
            return "No hay ningún usuario conectado en la sala todavía."

        try:
            await self.room.local_participant.perform_rpc(
                destination_identity=usuario,
                method="ir_a_pagina",
                payload=json.dumps({"ruta": valid}),
                response_timeout=8.0,
            )
        except Exception:
            logger.exception("RPC ir_a_pagina failed for route %s", valid)
            return f"No pude cambiar de página automáticamente. Pide a la persona ir a {valid}."

        return f"Navegación enviada a {valid}."

    @function_tool()
    async def cerrar_asistente(self, ctx: RunContext) -> str:
        """Cierra el panel del asistente cuando la persona terminó y dice que no necesita más ayuda."""
        usuario = find_user_identity(self.room)
        if not usuario:
            return "No hay ningún usuario conectado en la sala."

        try:
            await self.room.local_participant.perform_rpc(
                destination_identity=usuario,
                method="cerrar_asistente",
                payload="{}",
                response_timeout=5.0,
            )
        except Exception:
            logger.exception("RPC cerrar_asistente failed")
            return "No pude cerrar el panel automáticamente. Dile que puede cerrarlo con la X arriba a la derecha."

        return "OK. El panel se cerrará al terminar tu despedida. Di una sola frase breve y amable de despedida."
