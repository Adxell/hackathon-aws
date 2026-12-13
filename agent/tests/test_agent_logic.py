"""Unit tests for Banco Puente voice agent repository, RPC helpers, and privacy rules."""

from __future__ import annotations

import json
import sys
import unittest
from decimal import Decimal
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "agent"))

from src.guides_repo import GuidesRepository  # noqa: E402
from src.local_token_server import build_token_response  # noqa: E402
from src.prompts import SYSTEM_INSTRUCTIONS  # noqa: E402
from src.rpc_logic import (  # noqa: E402
    build_outside_action_speech,
    build_repeat_speech,
    build_requirements_result,
    build_simpler_help_prompt,
    build_step_completed_speech,
    parse_client_step_event,
    validate_route,
)

GUIAS_PATH = REPO_ROOT / "data" / "guias.json"


class GuidesRepositoryTests(unittest.TestCase):
    def test_loads_all_five_guides_and_step_payload_from_local_json(self) -> None:
        repo = GuidesRepository(local_path=GUIAS_PATH)
        processes = repo.list_processes()
        self.assertEqual(len(processes), 5)

        step = repo.get_step_payload("iniciar_sesion", 2)
        self.assertEqual(
            step,
            {
                "proceso": "iniciar_sesion",
                "paso": 2,
                "total_pasos": 4,
                "pagina": "/login",
                "elemento": "login-cedula",
                "accion": "escribir",
                "texto": "Escribe tu número de cédula en el cuadro que está brillando, sin puntos ni espacios.",
            },
        )
        self.assertIsNone(repo.get_step_payload("iniciar_sesion", 99))

    def test_normalizes_dynamodb_decimals_and_caches_scan(self) -> None:
        fake_table = mock.MagicMock()
        fake_table.scan.return_value = {
            "Items": [
                {
                    "producto": "iniciar_sesion",
                    "nombre": "Iniciar sesión",
                    "descripcion_simple": "Entra a tu cuenta.",
                    "requisitos": ["Cédula"],
                    "costo": "Gratis",
                    "pasos": [
                        {
                            "n": Decimal("1"),
                            "pagina": "/",
                            "elemento": "inicio-ingresar",
                            "accion": "clic",
                            "texto": "Toca Ingresar.",
                        }
                    ],
                }
            ]
        }
        fake_db = mock.MagicMock()
        fake_db.Table.return_value = fake_table

        repo = GuidesRepository(table_name="Guias", dynamodb_resource=fake_db, cache_ttl_seconds=60)
        step1 = repo.get_step_payload("iniciar_sesion", 1)
        step2 = repo.get_step_payload("iniciar_sesion", 1)

        self.assertIsNotNone(step1)
        self.assertIsInstance(step1["paso"], int)
        self.assertEqual(step1, step2)
        # Second lookup hits in-memory TTL cache instead of scanning DynamoDB again.
        self.assertEqual(fake_table.scan.call_count, 1)


class RpcLogicAndPrivacyTests(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = GuidesRepository(local_path=GUIAS_PATH)

    def test_validate_route_blocks_external_or_unknown_urls(self) -> None:
        self.assertEqual(validate_route("/certificados"), "/certificados")
        self.assertEqual(validate_route(" /login "), "/login")
        self.assertIsNone(validate_route("https://evil.example.com"))
        self.assertIsNone(validate_route("/admin"))

    def test_requirements_lookup_returns_catalog_data_or_helpful_fallback(self) -> None:
        res = build_requirements_result(self.repo, "descargar_certificados")
        self.assertIsInstance(res, dict)
        self.assertEqual(res["total_pasos"], 4)
        self.assertIn("requisitos", res)

        missing = build_requirements_result(self.repo, "producto_inventado")
        self.assertIsInstance(missing, str)
        self.assertIn("descargar_certificados", missing)

    def test_parse_client_step_event_discards_unexpected_sensitive_fields(self) -> None:
        raw = json.dumps(
            {
                "proceso": "iniciar_sesion",
                "paso": 2,
                "cedula": "10234567",
                "clave": "super-secret-password",
            }
        )
        parsed = parse_client_step_event(raw)
        self.assertEqual(parsed, {"proceso": "iniciar_sesion", "paso": 2})

        self.assertIsNone(parse_client_step_event("not-json"))
        self.assertIsNone(parse_client_step_event(json.dumps({"proceso": "iniciar_sesion", "paso": 0})))
        self.assertIsNone(parse_client_step_event(json.dumps({"proceso": "iniciar_sesion", "paso": True})))

    def test_step_completed_adds_privacy_reminder_before_password_and_finishes_on_last_step(self) -> None:
        before_password = build_step_completed_speech(self.repo, "iniciar_sesion", 2)
        self.assertIn("Paso 3:", before_password)
        self.assertIn("nunca decirlo en voz alta", before_password.lower())

        wrong_page = build_step_completed_speech(
            self.repo, "iniciar_sesion", 1, rpc_result="otra_pagina"
        )
        self.assertIn("Ir a esta página", wrong_page)

        last_step = build_step_completed_speech(self.repo, "iniciar_sesion", 4)
        self.assertIn("terminaste", last_step.lower())

    def test_outside_action_and_help_prompts_reference_current_step_text(self) -> None:
        outside = build_outside_action_speech(self.repo, "descargar_certificados", 2)
        self.assertIn("certificado", outside.lower())

        user_input, simpler = build_simpler_help_prompt(self.repo, "descargar_certificados", 2)
        self.assertTrue(user_input)
        self.assertIn("cotidianas", simpler.lower())

        repeat = build_repeat_speech(self.repo, "descargar_certificados", 2)
        self.assertIn("te repito", repeat.lower())

    def test_system_instructions_enforce_privacy_and_fictional_bank_rules(self) -> None:
        lowered = SYSTEM_INSTRUCTIONS.lower()
        self.assertIn("ficticio", lowered)
        self.assertIn("consultar_requisitos", lowered)
        self.assertIn("guiar_paso", lowered)
        self.assertIn("cerrar_asistente", lowered)
        self.assertIn("nunca lo diga en voz alta", lowered)

    def test_local_token_server_validates_env_and_mints_room_payload(self) -> None:
        with self.assertRaises(RuntimeError):
            build_token_response(api_key="", api_secret="sec", livekit_url="wss://demo.livekit.cloud")
        with self.assertRaises(RuntimeError):
            build_token_response(api_key="key", api_secret="sec", livekit_url="https://invalid")

        payload = build_token_response(
            api_key="APIkey",
            api_secret="APIsec",
            livekit_url="wss://demo.livekit.cloud",
            jwt_builder=lambda k, s, identity, room: f"jwt:{identity}:{room}",
        )
        self.assertEqual(payload["url"], "wss://demo.livekit.cloud")
        self.assertTrue(payload["sala"].startswith("sala-"))
        self.assertTrue(payload["token"].startswith("jwt:usuario-"))


if __name__ == "__main__":
    unittest.main()


class AccountMcpConfigTest(unittest.TestCase):
    def test_only_signed_in_participants_get_account_tools(self) -> None:
        from src.cuenta_mcp import MCP_TOKEN_ATTRIBUTE, account_mcp_config

        url = "https://banco.example/api/mcp/"
        self.assertEqual(
            account_mcp_config({MCP_TOKEN_ATTRIBUTE: "a.b.c"}, url),
            (url, {"Authorization": "Bearer a.b.c"}),
        )
        self.assertIsNone(account_mcp_config({}, url))
        self.assertIsNone(account_mcp_config({MCP_TOKEN_ATTRIBUTE: "  "}, url))
        self.assertIsNone(account_mcp_config({MCP_TOKEN_ATTRIBUTE: "a.b.c"}, None))
        # Never send the bearer token over plain HTTP.
        self.assertIsNone(account_mcp_config({MCP_TOKEN_ATTRIBUTE: "a.b.c"}, "http://banco.example/api/mcp/"))

    def test_prompt_forbids_inventing_balances(self) -> None:
        self.assertIn("nunca inventes cifras", SYSTEM_INSTRUCTIONS.lower())
        self.assertIn("consultar_saldo", SYSTEM_INSTRUCTIONS)
        self.assertIn("listar_tarjetas", SYSTEM_INSTRUCTIONS)
        self.assertIn("listar_creditos", SYSTEM_INSTRUCTIONS)
