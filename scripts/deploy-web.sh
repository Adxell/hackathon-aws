#!/usr/bin/env bash
set -euo pipefail

STACK_NAME="${1:-banco-puente}"
REGION="${AWS_REGION:-us-east-1}"

get_output() {
  aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --region "$REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" \
    --output text
}

TOKEN_URL="$(get_output TokenEndpointUrl)"
BUCKET="$(get_output WebBucketName)"
DIST_ID="$(get_output CloudFrontDistributionId)"
CF_URL="$(get_output CloudFrontUrl)"

if [[ -z "$BUCKET" || "$BUCKET" == "None" ]]; then
  echo "Error: stack '$STACK_NAME' outputs not found in region '$REGION'." >&2
  exit 1
fi

echo "Building web/ with VITE_TOKEN_URL=$TOKEN_URL..."
(cd web && VITE_TOKEN_URL="$TOKEN_URL" pnpm build)

echo "Syncing web/dist/client -> s3://$BUCKET..."
aws s3 sync web/dist/client "s3://$BUCKET" --delete --region "$REGION" \
  --exclude "index.html" --cache-control "public,max-age=31536000,immutable"
aws s3 cp web/dist/client/index.html "s3://$BUCKET/index.html" --region "$REGION" \
  --cache-control "no-cache,no-store,must-revalidate"

echo "Invalidating CloudFront /index.html ($DIST_ID)..."
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/index.html" >/dev/null

echo "Deployed! Open: $CF_URL"
