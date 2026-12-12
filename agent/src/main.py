"""LiveKit Agents 1.x worker entrypoint for Asistente Puente."""

from __future__ import annotations

import asyncio
import logging
import os

from dotenv import load_dotenv
from livekit import agents, rtc
from livekit.agents import AgentSession, JobContext, WorkerOptions
from livekit.plugins import aws, openai, silero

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


def _require_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def _prewarm(proc: agents.JobProcess) -> None:
    proc.userdata["vad"] = silero.VAD.load()


async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()

    repo = GuidesRepository.from_env()
    vad = ctx.proc.userdata.get("vad") or silero.VAD.load()

    session = AgentSession(
        vad=vad,
        stt=aws.STT(language=os.environ.get("TRANSCRIBE_LANGUAGE", "es-US")),
        llm=openai.LLM(
            model=_require_env("MODELO_NOMBRE"),
            base_url=_require_env("MODELO_URL"),
            api_key=_require_env("MODELO_API_KEY"),
        ),
        tts=aws.TTS(
            voice=os.environ.get("POLLY_VOICE", "Lupe"),
            speech_engine=os.environ.get("POLLY_ENGINE", "neural"),
            language=os.environ.get("POLLY_LANGUAGE", "es-US"),
        ),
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
