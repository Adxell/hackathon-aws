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
docker run --rm --env-file .env \
  -v "$(pwd)/data:/data:ro" \
  -e GUIDES_LOCAL_PATH=/data/guias.json \
  banco-puente-agent python -m src.main dev
```

## Pruebas unitarias

```bash
python3 -m unittest discover -s agent/tests -v
```
