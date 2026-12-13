#!/usr/bin/env bash
set -euo pipefail

DESIRED="${1:-}"
STACK_NAME="${2:-banco-puente}"
REGION="${AWS_REGION:-us-east-2}"

if [[ "$DESIRED" != "0" && "$DESIRED" != "1" && "$DESIRED" != "2" ]]; then
  echo "Usage: $0 <0|1|2> [stack-name]" >&2
  exit 1
fi

get_output() {
  aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --region "$REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" \
    --output text
}

CLUSTER="$(get_output AgentClusterName)"
SERVICE="$(get_output AgentServiceName)"

if [[ -z "$SERVICE" || "$SERVICE" == "None" ]]; then
  echo "Error: AgentServiceName not found in stack '$STACK_NAME'." >&2
  exit 1
fi

aws ecs update-service \
  --cluster "$CLUSTER" \
  --service "$SERVICE" \
  --desired-count "$DESIRED" \
  --region "$REGION" >/dev/null

echo "Updated ECS service '$SERVICE' in cluster '$CLUSTER' to desiredCount=$DESIRED."
