"""LiveKit Agents 1.x worker entrypoint for Asistente Puente (Gemini 4 Live realtime or STT/LLM/TTS)."""

from __future__ import annotations

import logging
import os
from typing import Any

from dotenv import load_dotenv
from livekit import agents, rtc
from livekit.agents import AgentSession, JobContext, WorkerOptions, inference, mcp
from livekit.plugins import openai, silero

from .agent import AsistenteBanco, send_guide_step_rpc
from .cuenta_mcp import account_mcp_config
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


def _build_pipeline_llm() -> Any:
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


def _build_session(vad: Any, tools: list[Any]) -> tuple[AgentSession, bool]:
    mode = os.environ.get("AGENT_MODE", "realtime").strip().lower()
    if mode != "pipeline":
        model = os.environ.get("LIVEKIT_REALTIME_MODEL", "google/gemini-4-live").strip()
        voice = os.environ.get("LIVEKIT_REALTIME_VOICE", "Aoede").strip()
        logger.info("Starting AgentSession in realtime mode: model=%s voice=%s", model, voice)
        return (
            AgentSession(
                llm=inference.RealtimeModel(model=model, voice=voice),
                tools=tools,
            ),
            True,
        )

    logger.info("Starting AgentSession in pipeline mode (STT + LLM + TTS)")
    return (
        AgentSession(
            vad=vad,
            stt=inference.STT(
                model=os.environ.get("LIVEKIT_STT_MODEL", "deepgram/nova-3"),
                language=os.environ.get("LIVEKIT_STT_LANGUAGE", "es"),
            ),
            llm=_build_pipeline_llm(),
            tts=_build_tts(),
            preemptive_generation=True,
            min_endpointing_delay=0.45,
            max_endpointing_delay=2.0,
            min_interruption_duration=0.75,
            min_interruption_words=2,
            false_interruption_timeout=1.2,
            resume_false_interruption=True,
            tools=tools,
        ),
        False,
    )


def _speak_text(
    session: AgentSession,
    text: str,
    *,
    is_realtime: bool,
    state_note: str = "",
) -> None:
    """Speaks deterministically via TTS in pipeline mode, or via direct Realtime prompt in audio-to-audio mode."""
    if is_realtime:
        prefix = f"{state_note} " if state_note else ""
        session.generate_reply(
            instructions=(
                f"{prefix}Di en español latinoamericano exactamente esta frase breve, "
                f"con tono cálido y sin agregar ni repetir nada más: {text}"
            )
        )
    else:
        session.say(text, add_to_chat_ctx=True)


def _prewarm(proc: agents.JobProcess) -> None:
    proc.userdata["vad"] = silero.VAD.load()


async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()

    repo = GuidesRepository.from_env()
    vad = ctx.proc.userdata.get("vad") or silero.VAD.load()

    participant = await ctx.wait_for_participant()
    tools: list[Any] = []
    config = account_mcp_config(participant.attributes, os.environ.get("BANCO_MCP_URL"))
    if config:
        url, headers = config
        tools.append(
            mcp.MCPToolset(
                id="cuenta",
                mcp_server=mcp.MCPServerHTTP(url, headers=headers, transport_type="streamable_http"),
            )
        )
    logger.info("Account data tools: %s", "enabled" if config else "disabled (no signed-in user)")
    session, is_realtime = _build_session(vad, tools)

    @ctx.room.local_participant.register_rpc_method("paso_completado")
    async def on_step_completed(data: rtc.RpcInvocationData) -> str:
        event = parse_client_step_event(data.payload)
        if not event:
            return "invalid_payload"
        proceso, paso = event["proceso"], event["paso"]
        logger.info("Step completed: proceso=%s paso=%s", proceso, paso)

        next_step = repo.get_step_payload(proceso, paso + 1)
        rpc_result = await send_guide_step_rpc(ctx.room, next_step) if next_step else "ok"
        state_note = (
            f"(Estado en pantalla: proceso={proceso}, paso={next_step['paso']} de {next_step['total_pasos']}. "
            f"Si el usuario dice listo o siguiente, llama a guiar_paso('{proceso}', {next_step['paso'] + 1}).)"
            if next_step and next_step["paso"] < next_step["total_pasos"]
            else f"(Estado en pantalla: proceso={proceso} en paso final.)"
            if next_step
            else (
                f"(Estado en pantalla: proceso={proceso} finalizado. "
                "Si la persona dice que ya no necesita nada más o se despide, llama a cerrar_asistente().)"
            )
        )
        _speak_text(
            session,
            build_step_completed_speech(repo, proceso, paso, rpc_result=rpc_result),
            is_realtime=is_realtime,
            state_note=state_note,
        )
        return "ok"

    @ctx.room.local_participant.register_rpc_method("accion_fuera")
    async def on_outside_action(data: rtc.RpcInvocationData) -> str:
        event = parse_client_step_event(data.payload)
        if not event:
            return "invalid_payload"
        _speak_text(
            session,
            build_outside_action_speech(repo, event["proceso"], event["paso"]),
            is_realtime=is_realtime,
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
            if is_realtime:
                session.generate_reply(instructions=instructions)
            else:
                session.generate_reply(user_input=user_input, instructions=instructions)
        else:
            _speak_text(
                session,
                build_repeat_speech(repo, event["proceso"], event["paso"]),
                is_realtime=is_realtime,
            )
        return "ok"

    await session.start(room=ctx.room, agent=AsistenteBanco(ctx.room, repo))
    _speak_text(session, GREETING_TEXT, is_realtime=is_realtime)


if __name__ == "__main__":
    agents.cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            prewarm_fnc=_prewarm,
        )
    )
