# Banco Puente — Asistente de Voz Accesible

Aplicación web bancaria **ficticia** diseñada para el **Reto 3: Impacto Social**. Integra un asistente de voz en tiempo real en un panel deslizable a la derecha (hoja inferior en móvil) que guía paso a paso a la persona sobre la interfaz real del banco a la izquierda, resaltando dónde tocar o escribir con efecto *spotlight* y mostrando transcripción en vivo.

> **Aviso:** Banco Puente es una entidad ficticia creada únicamente para demostración. Los requisitos y procesos son simulados.

## Stack

- **Frontend (`web/`):** React + TypeScript + TanStack Start (SPA mode para S3 + CloudFront) + Tailwind CSS + shadcn/ui + `livekit-client`.
- **Agente de voz (`agent/`):** Python 3.12 + LiveKit Agents 1.x + Amazon Transcribe (`es-US`) + Amazon Polly (`Lupe`, neural) + LLM compatible con OpenAI (con *function calling*) + DynamoDB.
- **Infraestructura (`infra/`):** AWS SAM / CloudFormation (DynamoDB `Guias`, API Gateway + Lambda de token con SSM Parameter Store, S3 + CloudFront OAC, ECS Fargate).
- **Catálogo único (`data/`):** `data/guias.json` define los requisitos y pasos (`data-guia`) compartidos entre frontend y base de datos.

## Validar el catálogo de guías

```bash
python3 data/validate_guias.py
```

## Flujo de branches

El proyecto se construye por PRs incrementales:

1. `chore/repo-setup` — Configuración base, reglas del proyecto y catálogo `data/guias.json`.
2. `feat/bank-web-ui` — Páginas accesibles de Banco Puente (inicio, login, registro, tarjeta, crédito y confirmación).
3. `feat/assistant-panel-spotlight` — Panel deslizable, *spotlight*, detección de pasos sin exponer datos y modo demo local.
4. `feat/token-lambda-dynamodb` — Plantilla AWS SAM, Lambda de token y *seed* de DynamoDB.
5. `feat/voice-agent-livekit` — Agente de voz en Python con LiveKit, Transcribe, Polly y herramientas.
6. `feat/livekit-frontend-integration` — Integración WebRTC + RPC + transcripción en vivo en el frontend.
7. `chore/ecs-deploy-accessibility-audit` — Despliegue en ECS Fargate (`AgentDesiredCount=0` por defecto) y auditoría WCAG 2.2 AA.
