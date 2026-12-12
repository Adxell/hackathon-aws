# Agente de Voz — Banco Puente

Worker en Python (**LiveKit Agents 1.x**) que conecta **LiveKit Cloud** con **Amazon Transcribe (`es-US`)**, **LLM compatible con OpenAI** (con *function calling*), **Amazon Polly (`Lupe`, neural)** y **DynamoDB (`Guias`)**.

## Variables necesarias (`.env`)

Copia `.env.example` desde la raíz del repo y completa:

- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (desde tu cuenta de LiveKit Cloud)
- `MODELO_URL`, `MODELO_NOMBRE`, `MODELO_API_KEY` (API compatible con OpenAI con soporte de *function calling*)
- `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (para Amazon Transcribe y Polly; en ECS Fargate usa el rol IAM de la tarea)
- `GUIDES_LOCAL_PATH=/data/guias.json` (opcional en local para probar sin DynamoDB) o `GUIDES_TABLE=Guias`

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
