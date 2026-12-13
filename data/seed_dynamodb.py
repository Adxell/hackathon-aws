#!/usr/bin/env python3
"""Idempotently loads data/guias.json into the DynamoDB Guias table."""

from __future__ import annotations

import argparse
import json
import os
from decimal import Decimal
from pathlib import Path
from typing import Any

from validate_guias import validate_guides


def load_guides_for_dynamodb(path: Path) -> list[dict[str, Any]]:
    validate_guides(path)
    # DynamoDB requires Decimal instead of float; parse_float guards any future numeric fields.
    return json.loads(path.read_text(encoding="utf-8"), parse_float=Decimal)


def seed_table(
    items: list[dict[str, Any]],
    table_name: str,
    region: str,
    dynamodb_resource: Any | None = None,
) -> int:
    if dynamodb_resource is None:
        import boto3

        dynamodb_resource = boto3.resource("dynamodb", region_name=region)

    table = dynamodb_resource.Table(table_name)
    with table.batch_writer() as batch:
        for item in items:
            batch.put_item(Item=item)
    return len(items)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Seed DynamoDB Guias table from data/guias.json")
    parser.add_argument(
        "--file",
        type=Path,
        default=Path(__file__).with_name("guias.json"),
        help="Path to guias.json",
    )
    parser.add_argument(
        "--table",
        default=os.environ.get("GUIDES_TABLE", "Guias"),
        help="Target DynamoDB table name (default: GUIDES_TABLE or Guias)",
    )
    parser.add_argument(
        "--region",
        default=os.environ.get("AWS_REGION", "us-east-2"),
        help="AWS region (default: AWS_REGION or us-east-2)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and list items without writing to AWS",
    )
    args = parser.parse_args(argv)

    items = load_guides_for_dynamodb(args.file)
    if args.dry_run:
        products = ", ".join(item["producto"] for item in items)
        print(f"DRY-RUN OK: {len(items)} guides ready for table '{args.table}' ({args.region}): {products}")
        return 0

    written = seed_table(items, table_name=args.table, region=args.region)
    print(f"OK: seeded {written} guides into DynamoDB table '{args.table}' ({args.region})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
