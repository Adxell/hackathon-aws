#!/bin/sh
# Lambda Web Adapter forwards API Gateway requests to this local server.
exec python -m uvicorn app.main:app --host 127.0.0.1 --port "${AWS_LWA_PORT:-8000}"
