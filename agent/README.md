# Agente de Voz — Banco Puente

Worker en Python (**LiveKit Agents 1.x**) conectado a **LiveKit Cloud**. Por defecto corre en modo **realtime audio-a-audio** (`google/gemini-4-live` con voz `Aoede` a través de LiveKit Inference) para baja latencia, y conserva un modo **pipeline** (`deepgram/nova-3` + LLM OpenAI-compatible + `cartesia/sonic-3`) como respaldo. Lee los requisitos y pasos desde `data/guias.json` (en local) o DynamoDB (`Guias`).

## Variables necesarias (`.env`)

Mínimas para ejecutar en local con LiveKit Cloud:

- `LIVEKIT_URL` (`wss://<tu-proyecto>.livekit.cloud`)
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- `GUIDES_LOCAL_PATH=/data/guias.json` (en Docker) o `../data/guias.json` (en local)

Opcionales:

- `AGENT_MODE=realtime` (por defecto) o `pipeline`
- `LIVEKIT_REALTIME_MODEL=google/gemini-4-live`, `LIVEKIT_REALTIME_VOICE=Aoede`
- `MODELO_URL`, `MODELO_NOMBRE`, `MODELO_API_KEY` (solo cuando `AGENT_MODE=pipeline`)

## Ejecutar en local con Docker (recomendado)

```bash
docker build -t banco-puente-agent ./agent

# Terminal 1: agente de voz
docker run --rm --env-file .env \
  -v "$(pwd)/data:/data:ro" \
  -e GUIDES_LOCAL_PATH=/data/guias.json \
  banco-puente-agent python -m src.main start

# Terminal 2: servidor local de tokens para web/ (sin desplegar AWS Lambda aún)
docker run --rm --env-file .env -p 8787:8787 \
  banco-puente-agent python -m src.local_token_server
```

En `web/.env.local` define `VITE_TOKEN_URL=http://localhost:8787/token` y corre `cd web && pnpm dev`.

## Pruebas unitarias

```bash
python3 -m unittest discover -s agent/tests -v
```
