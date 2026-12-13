# Banco Puente — Asistente de Voz Accesible

Aplicación web bancaria **ficticia** diseñada para el **Reto 3: Impacto Social**. Integra un asistente de voz en tiempo real en un panel deslizable a la derecha (hoja inferior en móvil) que guía paso a paso a la persona sobre la interfaz real del banco a la izquierda, resaltando dónde tocar o escribir con efecto *spotlight*, brillo ambiental azul/naranja y transcripción en vivo.

> **Aviso:** Banco Puente es una entidad ficticia creada únicamente para demostración. Los requisitos, trámites y certificados PDF son simulados y ningún dato personal sale del navegador.

## Stack

- **Frontend (`web/`):** React 19 + TypeScript + TanStack Start (SPA mode para S3 + CloudFront) + Tailwind CSS v4 + shadcn/ui + `livekit-client` (cargado bajo demanda con `import()`).
- **Agente de voz (`agent/`):** Python 3.12 + LiveKit Agents 1.x + **Gemini 4 Live** (`google/gemini-4-live`, audio-a-audio nativo con respaldo `AGENT_MODE=pipeline`) + DynamoDB (`Guias`).
- **Infraestructura (`infra/`):** AWS SAM / CloudFormation (DynamoDB `Guias`, API Gateway + Lambda de token con SSM Parameter Store, S3 privado + CloudFront OAC, ECR + ECS Fargate con `AgentDesiredCount=0` por defecto).
- **Catálogo único (`data/`):** `data/guias.json` define los 5 procesos guiados (`iniciar_sesion`, `cuenta_ahorros`, `tarjeta_credito`, `credito_libre_inversion`, `descargar_certificados`) y sus selectores `data-guia`.

## Ejecutar en local

1. **Solo frontend (modo demo local sin LiveKit):**
   ```bash
   cd web && pnpm install && pnpm dev
   ```
2. **Frontend + Agente de voz en vivo (LiveKit Cloud):**
   Consulta los pasos en [agent/README.md](agent/README.md) usando tu `.env` y `web/.env.local` (`VITE_TOKEN_URL=http://localhost:8787/token`).

## Despliegue en AWS (SAM + S3/CloudFront + ECS Fargate)

1. Guarda los secretos de LiveKit en **SSM Parameter Store** (`SecureString`):
   ```bash
   aws ssm put-parameter --name /banco/livekit/api_key --type SecureString --value "<API_KEY>"
   aws ssm put-parameter --name /banco/livekit/api_secret --type SecureString --value "<API_SECRET>"
   ```
2. Despliega la infraestructura base (por defecto `AgentDesiredCount=0` para $0 en Fargate):
   ```bash
   cp infra/samconfig.toml.example infra/samconfig.toml
   cd infra && sam build --use-container && sam deploy
   ```
3. Carga el catálogo de guías en DynamoDB:
   ```bash
   python3 data/seed_dynamodb.py --table Guias --region us-east-2
   ```
4. Publica el frontend:
   ```bash
   ./scripts/deploy-web.sh banco-puente
   ```
5. **Agente de voz en LiveKit Cloud** (despliegue usado en la demo; `agent/livekit.toml` es local e ignorado por git, CI usa `vars.LIVEKIT_AGENT_ID`). El agente lee `Guias` con un usuario IAM de solo lectura (`dynamodb:Scan`/`GetItem`) cuyas claves van como secretos de LiveKit, nunca en git:
   ```bash
   cd agent
   lk agent deploy                 # publicar cambios
   lk agent status && lk agent logs
   lk agent update-secrets --secrets "CLAVE=valor"
   ```
   *Alternativa en ECS Fargate:* pasa `AgentVpcId`/`AgentSubnetIds` en `sam deploy`, ejecuta `./scripts/deploy-agent.sh banco-puente` y enciende/apaga con `./scripts/set-agent-count.sh 1|0 banco-puente`.

## CI/CD (GitHub Actions)

`.github/workflows/ci-cd.yml`: cada PR corre `typecheck`, `test` y `build` del frontend más las pruebas Python. Al hacer merge a `main`, si pasan, despliega SAM, sincroniza `Guias`, publica la web y el agente en LiveKit Cloud.

- AWS se autentica por **OIDC** (sin claves guardadas) con el rol `banco-puente-github-deploy`, que solo confía en el environment `production` de este repo; ese environment solo acepta la rama `main`.
- Environment `production` → *variables:* `AWS_REGION`, `AWS_ROLE_ARN`, `LIVEKIT_URL`, `LIVEKIT_AGENT_ID`, `ALLOWED_ORIGIN`; *secrets:* `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.
- Crear el rol (una sola vez):
  ```bash
  aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com --client-id-list sts.amazonaws.com
  # trust: aud = sts.amazonaws.com, sub = repo:<owner>@<owner_id>/<repo>@<repo_id>:environment:production
  # (formato "immutable subject"; el prefijo exacto sale de: gh api repos/<owner>/<repo>/actions/oidc/customization/sub)
  aws iam create-role --role-name banco-puente-github-deploy --assume-role-policy-document file://trust.json
  aws iam attach-role-policy --role-name banco-puente-github-deploy --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
  ```

## Verificación y pruebas

```bash
python3 data/validate_guias.py
python3 -m unittest discover -s agent/tests -v
python3 -m unittest discover -s infra/tests -v
cd web && pnpm test && pnpm typecheck && pnpm build
```

## Checklist WCAG 2.2 AA (verificación manual con lector de pantalla)

- [x] Landmarks semánticos (`<header>`, `<nav>`, `<main>`, `<footer>`), enlace *"Saltar al contenido principal"* y un único `<h1>` por ruta (validado en `web/src/test/accessibility.test.tsx`).
- [x] Contraste mínimo 4.5:1, letra base `>= 18px`, foco visible (`:focus-visible`) y soporte de `prefers-reduced-motion`.
- [x] Regiones `aria-live="polite"` para transcripciones, cambios de paso y cierre automático; sin botones enfocables dentro de `aria-hidden="true"`.
- [ ] Prueba manual con NVDA (Windows) o VoiceOver (macOS) recorriendo un trámite completo solo con teclado (`Tab`, `Enter`, `Espacio`, `Escape`).
