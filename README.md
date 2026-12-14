# Banco Puente — Asistente de Voz Accesible

Aplicación web bancaria **ficticia** diseñada para el **Reto 3: Impacto Social**. Integra un asistente de voz en tiempo real en un panel deslizable a la derecha (hoja inferior en móvil) que guía paso a paso a la persona sobre la interfaz real del banco a la izquierda, resaltando dónde tocar o escribir con efecto *spotlight* y transcripción en vivo.

> **Aviso:** Banco Puente es una entidad ficticia creada únicamente para demostración. Los requisitos, trámites y certificados PDF son simulados y ningún dato personal sale del navegador.

## Arquitectura

![Arquitectura de Banco Puente: navegador, CloudFront, API Gateway, Lambdas, RDS y DynamoDB en AWS us-east-2, y el agente de voz en LiveKit Cloud](docs/arquitectura.svg)

Diagrama editable: [`docs/arquitectura.excalidraw`](docs/arquitectura.excalidraw) (ábrelo en [excalidraw.com](https://excalidraw.com) con *Open*).

- **Web:** CloudFront sirve la SPA desde S3 privado y envía `/api/*` (misma origen, cookie de sesión) a API Gateway.
- **Backend:** FastAPI en Lambda dentro de una VPC privada sin NAT; RDS PostgreSQL con autenticación IAM y RLS. El mismo Lambda expone el MCP de solo lectura en `/api/mcp`.
- **Voz:** el navegador pide un token a la Token Lambda (claves en SSM) y entra a una sala de LiveKit Cloud. El agente lee las guías de DynamoDB, consulta el MCP y usa LiveKit Inference; escala a cero.
- **Privacidad:** el front solo avisa `{ proceso, paso }` al agente; cédula, claves, OTP e ingresos nunca viajan por RPC ni logs.

## Stack

- **Frontend (`web/`):** React 19 + TypeScript + TanStack Start (SPA mode para S3 + CloudFront) + Tailwind CSS v4 + shadcn/ui + `livekit-client` (cargado bajo demanda con `import()`).
- **Agente de voz (`agent/`):** Python 3.12 + LiveKit Agents 1.x + **Gemini 4 Live** (`google/gemini-4-live`, audio-a-audio nativo con respaldo `AGENT_MODE=pipeline`) + DynamoDB (`Guias`).
- **Backend (`backend/`):** FastAPI (Python 3.12, gestionado con **uv**) en Lambda + Lambda Web Adapter, con **RDS Postgres 16** privado (IAM auth, sin NAT). Registro, ingreso y cambio de clave con Argon2id y sesión en cookie `httpOnly`.
  - Organizado por dominio en `backend/app/dominios/<dominio>/` (`auth`, `movimientos`, `tarjetas`, `creditos`), cada uno con `schemas.py` (Pydantic), `queries.py` (consultas SQLAlchemy) y `routes.py` (FastAPI). Lo compartido vive en `backend/app/core/` (`db`, `modelos`, `security`, `errores`, `limites`).
  - **Base de datos con SQLAlchemy 2** (psycopg 3):
    - Los modelos tipados (`Mapped`) están en `app/core/modelos.py`. El esquema lo definen las migraciones SQL de `backend/migrations/`, que tienen roles, *row-level security*, `CHECK` y permisos, así que SQLAlchemy nunca crea tablas. `tests/test_modelos.py` verifica que los modelos coincidan con la base real.
    - Hay una sesión por petición (`Sesion`). Las rutas hacen `commit()` explícito y lo que no se confirma se revierte al cerrar.
    - En Lambda, cada conexión nueva del pool firma un token IAM nuevo. El pool es pequeño (`pool_pre_ping`, `pool_recycle=300`) para no agotar conexiones de RDS.
  - **Errores:** todos responden `{"detail", "codigo"}`; los 422 dicen qué campo falló pero nunca devuelven lo que se escribió, y los 500 registran solo el tipo de error y el archivo.
  - **Rate limit:** 5 intentos de ingreso por minuto por cédula, 120 lecturas y 10 escrituras por minuto por persona (contadores en Postgres, compartidos entre Lambdas; claves guardadas como SHA-256), además del *throttling* de API Gateway. Responde `429` con `Retry-After`.
  - **Movimientos paginados:** `GET /api/movimientos?limite=20&cursor=…` (paginación por cursor `fecha_id`) y `GET /api/movimientos/resumen` para saldo y gastos por categoría. En `/cuenta` la tabla tiene encabezado fijo y carga la siguiente página al llegar al final del scroll.
- **MCP de solo lectura (`backend/app/mcp_server.py`, `/api/mcp/`):** el asistente de voz consulta saldo, movimientos y resumen por categoría **solo de la persona conectada**. La web pide `POST /api/asistente/token` (JWT de 30 min, audiencia distinta a la cookie), el Lambda de token lo pone en un atributo del participante y el agente lo envía como `Bearer`. Cada consulta corre con el rol `mcp_lector` (solo `SELECT`) y *row-level security* por usuario; cambiar la contraseña revoca el token.
- **Infraestructura (`infra/`):** AWS SAM / CloudFormation (DynamoDB `Guias`, API Gateway + Lambdas de token y backend, VPC privada + RDS, S3 privado + CloudFront OAC con `/api/*` hacia el backend). El agente de voz corre en **LiveKit Cloud**.
- **Catálogo único (`data/`):** `data/guias.json` define los 5 procesos guiados (`iniciar_sesion`, `cuenta_ahorros`, `tarjeta_credito`, `credito_libre_inversion`, `descargar_certificados`) y sus selectores `data-guia`.

## Ejecutar en local

1. **Solo frontend (modo demo local sin LiveKit):**
   ```bash
   cd web && pnpm install && pnpm dev
   ```
2. **Frontend + Agente de voz en vivo (LiveKit Cloud):**
   Consulta los pasos en [agent/README.md](agent/README.md) usando tu `.env` y `web/.env.local` (`VITE_TOKEN_URL=http://localhost:8787/token`).
3. **Backend (FastAPI + Postgres en Docker):**
   ```bash
   docker run -d --name bp-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=banco -p 127.0.0.1:55432:5432 postgres:16
   cd backend
   export DATABASE_URL=postgresql://postgres:dev@127.0.0.1:55432/banco JWT_SECRET=$(openssl rand -hex 32) COOKIE_SECURE=0
   uv run python -m app.migrate          # aplica migrations/*.sql
   uv run uvicorn app.main:app --reload  # http://127.0.0.1:8000/api/salud
   uv run pytest                         # pruebas contra ese Postgres
   ```
   Con el backend corriendo, `pnpm dev` en `web/` redirige `/api` a `127.0.0.1:8000`: `/registro` y `/login` crean la sesión y `/cuenta` muestra los movimientos, el botón *Generar movimientos de prueba* y el cambio de contraseña.

## Despliegue (AWS SAM + S3/CloudFront, agente en LiveKit Cloud)

1. Guarda los secretos de LiveKit en **SSM Parameter Store** (`SecureString`):
   ```bash
   aws ssm put-parameter --name /banco/livekit/api_key --type SecureString --value "<API_KEY>"
   aws ssm put-parameter --name /banco/livekit/api_secret --type SecureString --value "<API_SECRET>"
   ```
2. Crea el secreto del backend (una vez; clave maestra de RDS y llave JWT, valores aleatorios):
   ```bash
   aws secretsmanager create-secret --name banco-puente/backend --secret-string \
     "{\"db_master_password\":\"$(openssl rand -hex 24)\",\"jwt_secret\":\"$(openssl rand -hex 32)\"}"
   ```
3. Despliega la infraestructura (necesita `uv` y Python 3.12; uv lo provee: `export PATH="$(dirname $(uv python find 3.12)):$PATH"`):
   ```bash
   cp infra/samconfig.toml.example infra/samconfig.toml
   cd infra && sam build && sam deploy
   aws lambda invoke --function-name "$(aws cloudformation describe-stacks --stack-name banco-puente --query "Stacks[0].Outputs[?OutputKey=='MigrateFunctionName'].OutputValue" --output text)" out.json && cat out.json
   ```
4. Carga el catálogo de guías en DynamoDB:
   ```bash
   python3 data/seed_dynamodb.py --table Guias --region us-east-2
   ```
5. Publica el frontend:
   ```bash
   ./scripts/deploy-web.sh banco-puente
   ```
6. **Agente de voz en LiveKit Cloud** (despliegue usado en la demo; `agent/livekit.toml` es local e ignorado por git, CI usa `vars.LIVEKIT_AGENT_ID`). El agente lee `Guias` con un usuario IAM de solo lectura (`dynamodb:Scan`/`GetItem`) cuyas claves van como secretos de LiveKit, nunca en git:
   ```bash
   cd agent
   lk agent deploy                 # publicar cambios
   lk agent status && lk agent logs
   lk agent update-secrets --secrets "CLAVE=valor"
   lk agent update-secrets --secrets "BANCO_MCP_URL=https://<tu-cloudfront>/api/mcp/"   # una vez, para las herramientas de cuenta
   ```

## CI/CD (GitHub Actions)

`.github/workflows/ci-cd.yml`: cada PR corre `typecheck`, `test` y `build` del frontend, las pruebas Python y las del backend contra un Postgres de servicio. Al hacer merge a `main`, si pasan, despliega SAM, aplica las migraciones, sincroniza `Guias`, publica la web y el agente en LiveKit Cloud.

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
cd backend && uv run pytest   # requiere DATABASE_URL (ver "Ejecutar en local")
```

## Checklist WCAG 2.2 AA (verificación manual con lector de pantalla)

- [x] Landmarks semánticos (`<header>`, `<nav>`, `<main>`, `<footer>`), enlace *"Saltar al contenido principal"* y un único `<h1>` por ruta (validado en `web/src/test/accessibility.test.tsx`).
- [x] Contraste mínimo 4.5:1, letra base `>= 18px`, foco visible (`:focus-visible`) y soporte de `prefers-reduced-motion`.
- [x] Regiones `aria-live="polite"` para transcripciones, cambios de paso y cierre automático; sin botones enfocables dentro de `aria-hidden="true"`.
- [ ] Prueba manual con NVDA (Windows) o VoiceOver (macOS) recorriendo un trámite completo solo con teclado (`Tab`, `Enter`, `Espacio`, `Escape`).
