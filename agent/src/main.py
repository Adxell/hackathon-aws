"""LiveKit Agents 1.x worker entrypoint for Asistente Puente (LiveKit Cloud Inference)."""

from __future__ import annotations

import logging
import os
from typing import Any

from dotenv import load_dotenv
from livekit import agents, rtc
from livekit.agents import AgentSession, JobContext, WorkerOptions, inference
from livekit.plugins import openai, silero

from .agent import AsistenteBanco, send_guide_step_rpc
from .guides_repo import GuidesRepository
from .prompts import GREETING_TEXT
from .rpc_logic import (
    build_outside_action_speech,
    build_repeat_speech,
    build_simpler_help_prompt,
    build_step_completed_speech,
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

        kwargs: dict[str, Any] = {
            "model": model,
            "base_url": base_url,
            "api_key": api_key,
            "max_completion_tokens": 160,
        }
        # Minimize hidden thinking tokens on Gemini OpenAI-compat models for snappy voice latency.
        effort = os.environ.get("MODELO_REASONING_EFFORT", "").strip()
        if not effort and "generativelanguage.googleapis.com" in base_url:
            effort = "minimal"
        if effort:
            kwargs["reasoning_effort"] = effort
        return openai.LLM(**kwargs)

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
        # Low-latency turn-taking + false-interruption recovery to prevent speaker-echo stutters.
        preemptive_generation=True,
        min_endpointing_delay=0.45,
        max_endpointing_delay=2.0,
        min_interruption_duration=0.75,
        min_interruption_words=2,
        false_interruption_timeout=1.2,
        resume_false_interruption=True,
    )

    @ctx.room.local_participant.register_rpc_method("paso_completado")
    async def on_step_completed(data: rtc.RpcInvocationData) -> str:
        event = parse_client_step_event(data.payload)
        if not event:
            return "invalid_payload"
        proceso, paso = event["proceso"], event["paso"]
        logger.info("Step completed: proceso=%s paso=%s", proceso, paso)

        # Highlight next step immediately via RPC and speak deterministically without a slow double LLM turn.
        next_step = repo.get_step_payload(proceso, paso + 1)
        rpc_result = await send_guide_step_rpc(ctx.room, next_step) if next_step else "ok"
        session.say(
            build_step_completed_speech(repo, proceso, paso, rpc_result=rpc_result),
            add_to_chat_ctx=True,
        )
        return "ok"

    @ctx.room.local_participant.register_rpc_method("accion_fuera")
    async def on_outside_action(data: rtc.RpcInvocationData) -> str:
        event = parse_client_step_event(data.payload)
        if not event:
            return "invalid_payload"
        session.say(
            build_outside_action_speech(repo, event["proceso"], event["paso"]),
            add_to_chat_ctx=True,
        )
        return "ok"

    @ctx.room.local_participant.register_rpc_method("solicitar_ayuda_paso")
    async def on_step_help(data: rtc.RpcInvocationData) -> str:
        event = parse_client_step_event(data.payload)
        if not event:
            return "invalid_payload"
        tipo = event.get("tipo", "repetir")
        if tipo == "mas_facil":
            user_input, instructions = build_simpler_help_prompt(
                repo, event["proceso"], event["paso"]
            )
            session.generate_reply(user_input=user_input, instructions=instructions)
        else:
            session.say(
                build_repeat_speech(repo, event["proceso"], event["paso"]),
                add_to_chat_ctx=True,
            )
        return "ok"

    await session.start(room=ctx.room, agent=AsistenteBanco(ctx.room, repo))
    # Speak greeting directly (~200ms) instead of waiting on an initial cold LLM turn.
    session.say(GREETING_TEXT, add_to_chat_ctx=True)


if __name__ == "__main__":
    agents.cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            prewarm_fnc=_prewarm,
        )
    )
