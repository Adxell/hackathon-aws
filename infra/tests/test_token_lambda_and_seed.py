"""Unit tests for Token Lambda, DynamoDB seed script, and SAM template invariants."""

from __future__ import annotations

import json
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "data"))
sys.path.insert(0, str(REPO_ROOT / "infra" / "token_lambda"))

import handler as token_handler  # noqa: E402
import seed_dynamodb  # noqa: E402


class _FakeBatchWriter:
    def __init__(self, sink: list[dict]) -> None:
        self._sink = sink

    def __enter__(self) -> "_FakeBatchWriter":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        return None

    def put_item(self, Item: dict) -> None:
        self._sink.append(Item)


class _FakeTable:
    def __init__(self, sink: list[dict]) -> None:
        self._sink = sink

    def batch_writer(self) -> _FakeBatchWriter:
        return _FakeBatchWriter(self._sink)


class _FakeDynamoDb:
    def __init__(self) -> None:
        self.written_items: list[dict] = []
        self.table_name: str | None = None

    def Table(self, name: str) -> _FakeTable:
        self.table_name = name
        return _FakeTable(self.written_items)


class TokenLambdaTests(unittest.TestCase):
    def setUp(self) -> None:
        token_handler._cached_credentials = None

    def tearDown(self) -> None:
        token_handler._cached_credentials = None

    def test_options_preflight_returns_cors_headers(self) -> None:
        with mock.patch.dict(os.environ, {"ALLOWED_ORIGIN": "https://d123.cloudfront.net"}, clear=False):
            resp = token_handler.handler({"requestContext": {"http": {"method": "OPTIONS"}}}, None)
        self.assertEqual(resp["statusCode"], 204)
        self.assertEqual(resp["headers"]["Access-Control-Allow-Origin"], "https://d123.cloudfront.net")
        self.assertEqual(resp["body"], "")

    def test_missing_livekit_url_returns_safe_500(self) -> None:
        with mock.patch.dict(os.environ, {"LIVEKIT_URL": "https://not-websocket.example.com"}, clear=False):
            resp = token_handler.handler({"requestContext": {"http": {"method": "POST"}}}, None)
        self.assertEqual(resp["statusCode"], 500)
        body = json.loads(resp["body"])
        self.assertIn("error", body)

    def test_mints_token_and_caches_ssm_credentials_across_invocations(self) -> None:
        fake_ssm = mock.MagicMock()
        fake_ssm.get_parameter.side_effect = [
            {"Parameter": {"Value": "lk_api_key_test"}},
            {"Parameter": {"Value": "lk_api_secret_test"}},
        ]

        env = {
            "LIVEKIT_URL": "wss://demo.livekit.cloud",
            "ALLOWED_ORIGIN": "https://puente.example.com",
            "SSM_KEY_PREFIX": "/banco/livekit",
        }
        real_get_creds = token_handler._get_livekit_credentials
        with (
            mock.patch.dict(os.environ, env, clear=False),
            mock.patch.object(
                token_handler,
                "_get_livekit_credentials",
                side_effect=lambda: real_get_creds(ssm_client=fake_ssm),
            ),
            mock.patch.object(
                token_handler,
                "_mint_livekit_jwt",
                side_effect=lambda k, s, identity, room, mcp_token=None: f"jwt:{identity}:{room}",
            ) as mock_mint,
        ):
            r1 = token_handler.handler({"requestContext": {"http": {"method": "POST"}}}, None)
            r2 = token_handler.handler({"requestContext": {"http": {"method": "POST"}}}, None)

        self.assertEqual(r1["statusCode"], 200)
        self.assertEqual(r2["statusCode"], 200)
        # SSM must only be read once (2 parameters) across both warm invocations.
        self.assertEqual(fake_ssm.get_parameter.call_count, 2)
        self.assertEqual(mock_mint.call_count, 2)

        b1 = json.loads(r1["body"])
        b2 = json.loads(r2["body"])
        self.assertEqual(b1["url"], "wss://demo.livekit.cloud")
        self.assertTrue(b1["sala"].startswith("sala-"))
        self.assertNotEqual(b1["sala"], b2["sala"])
        self.assertNotIn("lk_api_secret_test", r1["body"])

    def test_mcp_token_is_optional_validated_and_passed_to_the_room_token(self) -> None:
        jwt_like = "aaa.bbb.ccc"
        ev = lambda body: {"requestContext": {"http": {"method": "POST"}}, "body": body}  # noqa: E731
        with (
            mock.patch.dict(os.environ, {"LIVEKIT_URL": "wss://demo.livekit.cloud"}, clear=False),
            mock.patch.object(token_handler, "_get_livekit_credentials", return_value=("k", "s")),
            mock.patch.object(token_handler, "_mint_livekit_jwt", return_value="jwt") as mint,
        ):
            self.assertEqual(token_handler.handler(ev(json.dumps({"mcp_token": jwt_like})), None)["statusCode"], 200)
            self.assertEqual(mint.call_args.kwargs["mcp_token"], jwt_like)
            self.assertEqual(token_handler.handler(ev(""), None)["statusCode"], 200)
            self.assertIsNone(mint.call_args.kwargs["mcp_token"])
            for bad in ("{no json", json.dumps({"mcp_token": "x" * 10}), json.dumps({"mcp_token": 5}),
                        json.dumps({"mcp_token": "a.b.c" + "d" * 3000})):
                resp = token_handler.handler(ev(bad), None)
                self.assertEqual(resp["statusCode"], 400, bad[:30])
                self.assertNotIn("Traceback", resp["body"])

    def test_ssm_error_does_not_leak_exception_text(self) -> None:
        with (
            mock.patch.dict(os.environ, {"LIVEKIT_URL": "wss://demo.livekit.cloud"}, clear=False),
            mock.patch.object(
                token_handler,
                "_get_livekit_credentials",
                side_effect=RuntimeError("sensitive-ssm-internal-detail"),
            ),
        ):
            resp = token_handler.handler({"requestContext": {"http": {"method": "POST"}}}, None)
        self.assertEqual(resp["statusCode"], 500)
        self.assertNotIn("sensitive-ssm-internal-detail", resp["body"])


class SeedDynamoDbTests(unittest.TestCase):
    def test_seed_table_writes_all_five_guides(self) -> None:
        guides_path = REPO_ROOT / "data" / "guias.json"
        items = seed_dynamodb.load_guides_for_dynamodb(guides_path)
        fake_db = _FakeDynamoDb()

        count = seed_dynamodb.seed_table(items, table_name="Guias", region="us-east-1", dynamodb_resource=fake_db)
        self.assertEqual(count, 5)
        self.assertEqual(fake_db.table_name, "Guias")
        products = {item["producto"] for item in fake_db.written_items}
        self.assertEqual(
            products,
            {
                "iniciar_sesion",
                "cuenta_ahorros",
                "tarjeta_credito",
                "credito_libre_inversion",
                "descargar_certificados",
            },
        )

    def test_cli_dry_run_exits_zero(self) -> None:
        rc = seed_dynamodb.main(["--dry-run", "--table", "GuiasTest"])
        self.assertEqual(rc, 0)


class SamTemplateInvariantTests(unittest.TestCase):
    def test_template_contains_security_cost_and_spa_invariants(self) -> None:
        tpl = (REPO_ROOT / "infra" / "template.yaml").read_text(encoding="utf-8")

        for required_resource in (
            "GuiasTable:",
            "TokenApi:",
            "TokenFunction:",
            "TokenFunctionLogGroup:",
            "WebBucket:",
            "WebOriginAccessControl:",
            "WebDistribution:",
            "WebBucketPolicy:",
            "Database:",
            "ApiFunction:",
            "MigrateFunction:",
        ):
            self.assertIn(required_resource, tpl)

        # Cost safety & least privilege
        self.assertIn("BillingMode: PAY_PER_REQUEST", tpl)
        self.assertIn("RetentionInDays: 7", tpl)
        self.assertIn("PriceClass: PriceClass_100", tpl)
        self.assertIn("BlockPublicAcls: true", tpl)
        self.assertNotIn("dynamodb:*", tpl)
        self.assertIn("parameter${SsmKeyPrefix}/api_key", tpl)
        self.assertIn("parameter${SsmKeyPrefix}/api_secret", tpl)
        self.assertNotIn("ssm:*", tpl)

        # Backend database: private, encrypted, IAM auth, and no paid NAT path
        self.assertIn("PubliclyAccessible: false", tpl)
        self.assertIn("StorageEncrypted: true", tpl)
        self.assertIn("EnableIAMDatabaseAuthentication: true", tpl)
        self.assertIn("DBInstanceClass: db.t4g.micro", tpl)
        self.assertNotIn("AWS::EC2::NatGateway", tpl)
        self.assertNotIn("AWS::EC2::InternetGateway", tpl)
        self.assertIn("SourceSecurityGroupId: !Ref BackendLambdaSecurityGroup", tpl)

        # SPA routing fallback on CloudFront
        self.assertIn("ErrorCode: 403", tpl)
        self.assertIn("ErrorCode: 404", tpl)
        self.assertIn("ResponsePagePath: /index.html", tpl)


if __name__ == "__main__":
    unittest.main()
