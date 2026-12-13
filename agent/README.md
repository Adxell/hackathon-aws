# Agente de Voz — Banco Puente

Worker en Python (**LiveKit Agents 1.x**) conectado a **LiveKit Cloud** usando **LiveKit Inference** para voz en español (`deepgram/nova-3` STT + `cartesia/sonic-3` TTS) y tu **LLM OpenAI-compatible** (o el LLM de LiveKit Inference si no defines `MODELO_API_KEY`), leyendo las guías desde `data/guias.json` (en local) o DynamoDB (`Guias`).

## Variables necesarias (`.env`)

Mínimas para probar en local con tu cuenta de LiveKit Cloud:

- `LIVEKIT_URL` (`wss://<tu-proyecto>.livekit.cloud`)
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- `GUIDES_LOCAL_PATH=/data/guias.json` (en Docker) o `../data/guias.json` (en local)

Opcionales para usar tu propio modelo OpenAI-compatible:

- `MODELO_URL`, `MODELO_NOMBRE`, `MODELO_API_KEY`

## Ejecutar en local con Docker (recomendado)

```bash
docker build -t banco-puente-agent ./agent

# Terminal 1: agente de voz
docker run --rm --env-file .env \
  -v "$(pwd)/data:/data:ro" \
  -e GUIDES_LOCAL_PATH=/data/guias.json \
  banco-puente-agent python -m src.main dev

# Terminal 2: servidor local de tokens para web/ (sin desplegar AWS Lambda aún)
docker run --rm --env-file .env -p 8787:8787 \
  banco-puente-agent python -m src.local_token_server
```

Y en `web/.env.local` agrega `VITE_TOKEN_URL=http://localhost:8787/token` antes de correr `cd web && pnpm dev`.

## Pruebas unitarias

```bash
python3 -m unittest discover -s agent/tests -v
```
