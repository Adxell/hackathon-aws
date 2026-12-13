#!/usr/bin/env bash
set -euo pipefail

STACK_NAME="${1:-banco-puente}"
IMAGE_TAG="${2:-latest}"
REGION="${AWS_REGION:-us-east-1}"

get_output() {
  aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --region "$REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" \
    --output text
}

REPO_URI="$(get_output AgentRepositoryUri)"
CLUSTER="$(get_output AgentClusterName)"
SERVICE="$(get_output AgentServiceName)"

if [[ -z "$REPO_URI" || "$REPO_URI" == "None" ]]; then
  echo "Error: AgentRepositoryUri not found in stack '$STACK_NAME'." >&2
  exit 1
fi

REGISTRY="${REPO_URI%%/*}"
echo "Logging in to ECR ($REGISTRY)..."
aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY"

echo "Building and pushing $REPO_URI:$IMAGE_TAG..."
docker build -t "$REPO_URI:$IMAGE_TAG" ./agent
docker push "$REPO_URI:$IMAGE_TAG"

if [[ -n "$SERVICE" && "$SERVICE" != "None" ]]; then
  echo "Forcing new ECS deployment on $CLUSTER/$SERVICE..."
  aws ecs update-service \
    --cluster "$CLUSTER" \
    --service "$SERVICE" \
    --force-new-deployment \
    --region "$REGION" >/dev/null
  echo "Deployment triggered. Use ./scripts/set-agent-count.sh 1 to start the demo agent."
else
  echo "Image pushed. Pass AgentVpcId and AgentSubnetIds in sam deploy to create the ECS service."
fi
