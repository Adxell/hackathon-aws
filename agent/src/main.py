"""LiveKit Agents 1.x worker entrypoint for Asistente Puente (LiveKit Cloud Inference)."""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any

from dotenv import load_dotenv
from livekit import agents, rtc
from livekit.agents import AgentSession, JobContext, WorkerOptions, inference
from livekit.plugins import openai, silero

from .agent import AsistenteBanco
from .guides_repo import GuidesRepository
from .prompts import GREETING_INSTRUCTIONS
from .rpc_logic import (
    build_outside_action_instruction,
    build_step_completed_instruction,
    build_step_help_instruction,
    parse_client_step_event,
)

load_dotenv()

logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
logger = logging.getLogger("banco-puente.agent")


def _build_llm() -> Any:
    """Uses own OpenAI-compatible model when MODELO_API_KEY is set, otherwise LiveKit Inference."""
    api_key = os.environ.get("MODELO_API_KEY", "").strip()
    if api_key:
        model = os.environ.get("MODELO_NOMBRE", "").strip()
        base_url = os.environ.get("MODELO_URL", "").strip()
        if not model or not base_url:
            raise RuntimeError("Set MODELO_NOMBRE and MODELO_URL alongside MODELO_API_KEY")
        return openai.LLM(model=model, base_url=base_url, api_key=api_key)

    return os.environ.get("LIVEKIT_LLM_MODEL", "openai/gpt-4o-mini")


def _build_tts() -> Any:
    model = os.environ.get("LIVEKIT_TTS_MODEL", "cartesia/sonic-3")
    voice = os.environ.get("LIVEKIT_TTS_VOICE", "").strip()
    kwargs: dict[str, Any] = {
        "model": model,
        "language": os.environ.get("LIVEKIT_TTS_LANGUAGE", "es"),
    }
    if voice:
        kwargs["voice"] = voice
    return inference.TTS(**kwargs)


def _prewarm(proc: agents.JobProcess) -> None:
    proc.userdata["vad"] = silero.VAD.load()


async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()

    repo = GuidesRepository.from_env()
    vad = ctx.proc.userdata.get("vad") or silero.VAD.load()

    session = AgentSession(
        vad=vad,
        stt=inference.STT(
            model=os.environ.get("LIVEKIT_STT_MODEL", "deepgram/nova-3"),
            language=os.environ.get("LIVEKIT_STT_LANGUAGE", "es"),
        ),
        llm=_build_llm(),
        tts=_build_tts(),
    )

    background_tasks: set[asyncio.Task[object]] = set()

    def _trigger_reply(instructions: str) -> None:
        task = asyncio.create_task(session.generate_reply(instructions=instructions))
        background_tasks.add(task)
        task.add_done_callback(background_tasks.discard)

    @ctx.room.local_participant.register_rpc_method("paso_completado")
    async def on_step_completed(data: rtc.RpcInvocationData) -> str:
        event = parse_client_step_event(data.payload)
        if not event:
            return "invalid_payload"
        logger.info("Step completed: proceso=%s paso=%s", event["proceso"], event["paso"])
        _trigger_reply(build_step_completed_instruction(repo, event["proceso"], event["paso"]))
        return "ok"

    @ctx.room.local_participant.register_rpc_method("accion_fuera")
    async def on_outside_action(data: rtc.RpcInvocationData) -> str:
        event = parse_client_step_event(data.payload)
        if not event:
            return "invalid_payload"
        _trigger_reply(build_outside_action_instruction(repo, event["proceso"], event["paso"]))
        return "ok"

    @ctx.room.local_participant.register_rpc_method("solicitar_ayuda_paso")
    async def on_step_help(data: rtc.RpcInvocationData) -> str:
        event = parse_client_step_event(data.payload)
        if not event:
            return "invalid_payload"
        tipo = event.get("tipo", "repetir")
        _trigger_reply(build_step_help_instruction(repo, tipo, event["proceso"], event["paso"]))
        return "ok"

    await session.start(room=ctx.room, agent=AsistenteBanco(ctx.room, repo))
    await session.generate_reply(instructions=GREETING_INSTRUCTIONS)


if __name__ == "__main__":
    agents.cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            prewarm_fnc=_prewarm,
        )
    )
