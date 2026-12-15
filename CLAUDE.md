# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev           # Start dev server on 0.0.0.0:3000
pnpm build         # Production build
pnpm lint          # ESLint (Next.js config)
pnpm typecheck     # TypeScript type check without emit
pnpm knowledge:build  # Regenerate the assistant's product map (src/generated/help-catalog.json)
pnpm knowledge:check  # Fail if the map is stale or a guide points to a missing route/help id
pnpm n8n:help         # Regenerate n8n-workflows/help-*.json (never edit them by hand)
pnpm n8n:dev <cmd>    # Edit DEV n8n workflows: list/status/pull/diff/copy/push (see "Workflows de n8n")
pnpm i18n:check       # Same keys in every src/messages/*.json + same ICU placeholders on changed keys
pnpm i18n:audit       # Same, but checks placeholders on every key
pnpm migration:inventory  # Regenerate docs/backend-migration/inventario from the n8n workflows (read-only)
pnpm api:dev          # Python backend (apps/api) on :8000; migrated routes in Python, the rest proxied to n8n DEV
pnpm dev:local        # Front on :3000 pointing to the local backend (only NEXT_PUBLIC_API_URL changes)
pnpm api:test         # Backend unit tests · pnpm api:parity: n8n DEV vs local, same responses · pnpm api:check: ruff + mypy
pnpm api:worker       # Taskiq worker (outbox + jobs) · pnpm api:scheduler: crons (one instance) · pnpm infra:up: local Redis
pnpm api:client       # Regenerate the /v1 TS client (apps/api/openapi.json → src/services/v1/schema.d.ts); --check fails if stale
pnpm api:perms        # Permission catalog with stable indexes (packages/permissions/catalog.json + Perm enum); reads DEV read-only; --check fails if stale
pnpm api:db:clone     # Recreate dev-migration from DEV + Alembic revisions (--confirm) · pnpm migration:dates: classify naive date columns
pnpm test:unit        # Front unit tests (vitest: src/**/*.test.ts)
```

**Before committing:** Always run `pnpm typecheck && pnpm lint`. The pre-commit hook (`.githooks/pre-commit`, set by `pnpm install`) regenerates the product map and blocks the commit if an assistant guide broke; when `src/messages/` is staged it also runs `i18n:check --staged` and blocks on missing keys or mismatched placeholders.

## Architecture

Healthcare/dental clinic management SaaS. Next.js 16 App Router (Turbopack) + React 19 + TypeScript strict mode + Tailwind CSS + shadcn/ui. Locale routing lives in `src/proxy.ts` (Next 16 name for middleware); next-intl 4 does not accept `undefined` as a `t()` value (use `?? ''`).

**Key libraries:** React Hook Form + Zod, next-intl, Google Genkit, Recharts, Radix UI, next-themes, date-fns, Firebase.

### Directory structure

```
src/
├── app/[locale]/          # i18n-routed App Router pages
├── components/
│   ├── ui/                # shadcn/ui primitives
│   └── [feature]/         # Feature-specific components
├── context/               # AuthContext, AlertNotificationsContext
├── hooks/                 # Custom hooks (useAuth, usePermissions, etc.)
├── services/api.ts        # Centralized API client
├── lib/
│   ├── types.ts           # All shared types (central, 958 lines)
│   ├── permissions.ts     # Permission filtering utilities
│   └── utils.ts
├── constants/
│   ├── routes.ts          # All API endpoint definitions (~200+ endpoints)
│   └── permissions.ts     # Permission code constants
├── config/nav.ts          # Navigation menu with permission guards
├── ai/flows/              # Google Genkit AI flows
└── messages/{en,es}.json  # i18n translation files
```

Outside `src/`, each kind of file has one home. Keep it that way when adding files:

- `n8n-workflows/`: **only n8n workflow JSON, flat (no subfolders)**, named `<workflow-name-in-kebab>.json`. Older files keep their existing kebab names (`flow-*.json`, etc.).
- `docs/`: **only documentation** (`.md`, plus the `.docx`/`.xlsx` documents). No workflows, SQL or scripts. Per-endpoint notes for n8n go in `docs/n8n/`.
- `scripts/`: **only scripts**, grouped by purpose: `n8n/` (workflow generators + `n8n-dev.mjs`), `db/` (DEV seeds and ad-hoc SQL), `docs/` (`.docx` generators), `knowledge/`, `i18n/`, `videos/`, `migration/` (inventory of the n8n → Python backend migration).
- `database/`: legacy schema history (Liquibase + numbered SQL in `database/scripts/`: applied, don't edit, **don't add new ones**). New schema changes go through **Alembic** in `apps/api/migrations` (decision D5 of `docs/backend-migration/11-decisiones-y-riesgos.md`): `pnpm api:migration:new "<descripción>"`, write `upgrade` and `downgrade`, test with `pnpm api:test`, apply with `pnpm api:migrate`. Revisions are applied to **`dev-migration`** (a clone of DEV on the same server, `DATABASE_URL` in `apps/api/.env`), **never to DEV** (`n8n_project`, `DEV_DATABASE_URL`, read-only: cloning and comparing). Still show the exact SQL (`alembic upgrade head --sql`) and get the user's OK before applying. `pnpm api:db:clone --confirm` recreates the clone from DEV and reapplies the revisions. Baseline `0001` = DEV schema on 2026-12-14; DEV has no migration objects at all (not even `alembic_version`). **Same data, different structure:** n8n (DEV) and the new backend (clone) are tested on the same dataset — every revision must apply to a fresh copy of DEV keeping its data, and `pnpm test:migration` starts by recloning (`sync` step).

### API layer

`src/services/api.ts` wraps all HTTP calls with Bearer token auth (from localStorage). Base URL and all env-derived values come from `src/lib/runtime-config.ts` — **never read `process.env` or `NEXT_PUBLIC_*` directly**. Route constants live in `src/constants/routes.ts` — never hardcode API routes inline.

### Auth & permissions

`AuthContext` manages JWT token, user data, roles, and cash session state (all persisted in localStorage). The permission system is role-based:

- `usePermissions()` hook — `hasPermission(code)`, `hasAnyPermission([])`, `hasAllPermissions([])`
- `<Can>` component — conditional UI rendering
- `<PrivateRoute>` — route-level protection
- Navigation menu in `src/config/nav.ts` is filtered by permissions at runtime

**When adding pages, buttons, or any access-controlled UI:** load and follow the `permissions-protection` skill.

### Guided assistant & product map

An in-app assistant (`src/components/help/`) guides onboarding and runs step-by-step guides that open dialogs and fill forms, always leaving the final OK to the user. UI primitives emit stable `data-help-id`s (`<route-scope>.<kind>.<name>`) automatically; `knowledge/` holds the hand-written screen fichas, guides and onboarding journey. See [`docs/onboarding-asistente.md`](docs/onboarding-asistente.md) and load the `help-catalog` skill when touching screens.

### Internationalization

All routes are under `[locale]/` — locales are defined in `src/i18n.ts` (`en` English, `es` Spanish LatAm/Uruguay, `es-ES` Castilian Spanish/Spain). Use `useTranslations()` from next-intl.

**Whenever you add or change translations, update every existing translation file — never just one or two.** That means all files in `src/messages/*.json` (currently `en.json`, `es.json` and `es-ES.json`), with the same key path and the same ICU placeholders (`{name}`, `{count, plural, ...}`) in each. If a client override under `src/messages/overrides/<client>/` already overrides the changed key, update it in all of that client's locale files too. Before finishing, verify that all base locale files have exactly the same set of keys.

- `es.json` uses the Rioplatense/LatAm register already present in the file.
- `es-ES.json` uses Castilian Spanish with **tú** (no voseo, no usted): `Introduce`, `Selecciona`, `Inténtalo de nuevo`, `¿Seguro que quieres…?`, `Se ha producido un error`, `añadir`, `importe`, `reservar`.

**Per-client overrides:** a client can override specific translation keys via `src/messages/overrides/<NEXT_PUBLIC_CLIENT_ID>/<locale>.json` (partial file — only the changed keys; everything else falls back to the base). `src/i18n.ts` deep-merges the base with the client's override. See [`docs/i18n-overrides.md`](docs/i18n-overrides.md).

## Code Conventions

### TypeScript

- `interface` for object shapes, `type` for primitives/unions
- All shared types go in `src/lib/types.ts`
- Use `z.infer<typeof schema>` for form data types
- Prefer union types over enums

### Components

Interactive components need `'use client'`. Use `React.forwardRef` + `displayName` for reusable UI components. Use `cn()` from `@/lib/utils` for conditional class merging.

### Import order (with blank lines between groups)

1. React and external libraries
2. `@/components/ui/*`
3. `@/components/*` (feature components)
4. Hooks, utilities, services
5. Types, constants, config

### Naming

- Components/types: `PascalCase`
- Files: `kebab-case`
- Functions/variables: `camelCase`
- Constants: `SCREAMING_SNAKE_CASE`
- Hooks: `use` prefix

### Forms

React Hook Form + Zod only. Define the schema first, then derive the TypeScript type with `z.infer`.

## Skills to use

| Skill | When |
| ------- | ------ |
| `frontend-design` | Creating/improving UI components and pages |
| `vercel-react-best-practices` | Any React/Next.js code task |
| `permissions-protection` | Any access control or conditional UI work |
| `tailwind-v4-shadcn` | Tailwind/shadcn issues, dark mode, CSS variables |
| `date-formatting` | Any time a date or datetime is read, displayed, or sent to the backend |
| `ux-interaction-patterns` | Any button, form, dialog, row action or fetch that talks to the backend (in-flight locking, timeouts, loading/error/empty states) |
| `help-catalog` | Adding/changing a page, form, button, tab or menu item, or writing an assistant guide (help ids, screen fichas, use cases, onboarding journey) |

## Environment variables

> **IMPORTANT:** See [`docs/runtime-config.md`](docs/runtime-config.md) before working with env vars.

Variables are injected at **runtime** (not build time) via `window.__INVOKEIA_RUNTIME_CONFIG__` — a `<script>` tag written by the Server Component `src/app/[locale]/layout.tsx`. Always access them through the getters in `src/lib/runtime-config.ts`, never via `process.env` directly.

## Backend migration (apps/api)

The n8n backend is being migrated to a multitenant Python backend (plan: `docs/backend-migration/`, **binding decisions: `docs/backend-migration/11-decisiones-y-riesgos.md`**, local setup: `apps/api/README.md`). In DEV it is migrated gradually; production switches once per client at the end. Rules for every migration commit:

- **New REST contract, pages untouched.** Backend endpoints are REST under `/v1` (OpenAPI, generated TS client, RFC 9457 errors), merging chained calls into one operation where it makes sense. Pages keep calling their old routes: `src/services/api.ts` routes each migrated old route through an adapter in `src/services/legacy-adapters/` that calls `/v1` and returns the shape the page already uses. Only `NEXT_PUBLIC_API_URL` changes; touch page code only when unavoidable. No screen redesigns.
- **Proven equal by business result.** Each migrated operation gets parity cases (`apps/api/tests/parity/`) that run the same business case through n8n DEV and through `/v1` + adapter and compare the effect: rows written, amounts, states, queued messages, and what the page receives. Differences on purpose are declared with their reason. Run `pnpm test:migration -- --label <stage>`, commit the report in `apps/api/parity-reports/` and load it into the Tests-Backend sheet.
- **Multitenant and dates from day one.** Every query is tenant-scoped (`ctx.tenant_id`); datetimes are timezone-aware (doc 12), with `legacy_columns.py` handling columns n8n still writes until the cutover.
- **Commit naming:** migration commits are titled `fX-featX.Y: …` (X = phase, Y = feature number in that phase, see `docs/backend-migration/08-plan-de-fases-y-pruebas.md`); use the same id as the suite label (`pnpm test:migration -- --label fX-featX.Y`) and in the Tests-Backend sheet. Don't estimate effort in person-days: the migration is automated.
- **Fix security as you go.** Any security issue found in what you touch (backend, n8n workflow or front) is fixed in that same work, not left for later.
- **DEV database is shared; the backend works on `dev-migration`.** The Python backend, its tests and Alembic use the `dev-migration` clone; DEV (`n8n_project`) is only read. Parity and tests must not leave data behind in either base: read-only cases, or cases that clean up what they create.

## Workflows de n8n (n8n de DEV)

Todo cambio en un workflow de n8n (crear, leer para modificar, editar, subir) pasa por `pnpm n8n:dev` (`scripts/n8n/n8n-dev.mjs`, API pública de n8n). No editar workflows a partir de `sync_workflows_invokeia` (es solo la copia diaria/historial) ni de copias viejas.

| Comando `pnpm n8n:dev …` | Qué hace |
| --- | --- |
| `list [filtro]` | Workflows remotos, marcando el estado de los descargados |
| `status [id\|nombre]` | Local vs. remoto: al día / remoto más nuevo / editado en local / CONFLICTO |
| `pull <id\|nombre> [--force]` | Baja la última versión; no pisa cambios locales sin `--force` (y aun así guarda backup) |
| `diff <id\|nombre> [--remote]` | Mis cambios vs. lo bajado (nodos, parámetros, SQL/código línea a línea, conexiones) |
| `copy <id\|nombre> [--to <repo>]` | Deja la copia en `n8n-workflows/` del repo/worktree desde el que se ejecuta |
| `push <id\|nombre> --confirm` / `create <archivo> --confirm` | Escribe en n8n; sin `--confirm` solo simula |

Los datos viven en `.n8n/` del **checkout principal** (fuera de git, compartido por todos los worktrees, porque el n8n de DEV es uno solo): `.env` con `N8N_API_URL`/`N8N_API_KEY`, `workflows/` (copia de trabajo), `base/` (lo que vino de n8n), `backups/` y `state.json`.

1. **Antes de editar:** `status <id|nombre>`. Si no está descargado o el remoto es más nuevo → `pull`. Si está *editado en local* → avisar de que hay cambios pendientes. Si hay *CONFLICTO* → parar, mostrar `diff --remote` y preguntar; nunca `pull --force` sin que el usuario lo pida.
2. **Editar** solo `.n8n/workflows/*.json`. Conservar ids de nodos, credenciales y `webhookId`; los nodos nuevos llevan un UUID nuevo como `id`.
3. **Dejar la copia en la rama actual:** después de cada edición, `copy <id|nombre>` desde el repo/worktree en uso. Reemplaza en su sitio el archivo del mismo workflow en `n8n-workflows/` (mismo `id`, o mismo nombre si el archivo no tiene `id`) o crea `<nombre-en-kebab>.json`, para que quede registrado en la rama qué workflows se tocaron. Se commitea con el resto de los cambios de la rama; antes, revisar que el JSON no lleve secretos en claro (tokens o keys en nodos Code/HTTP).
4. **Mostrar el `diff` y avisar. Nunca subir** sin que el usuario lo pida explícitamente en su mensaje ("súbelo", "subilo", "push") para ese workflow; una orden vale para ese push. Un hook global (`~/.claude/hooks/n8n-push-guard.mjs`) bloquea `push`/`create --confirm` sin esa orden.
5. Si `push` aborta porque el remoto cambió, no forzar: `diff --remote`, rehacer los cambios sobre la versión nueva (`pull`) y volver a preguntar.
6. **Después de un push**, volver a ejecutar `copy` para que la copia de la rama tenga el `versionId` publicado.

Excepción: los workflows generados no se editan a mano ni se pisan con `copy`. Se cambia el generador y se regeneran: `help-*.json` (`pnpm n8n:help`), `flow-perio-record.json` y `flow-aesthetic-record.json` (`node scripts/n8n/generate-{perio,aesthetic}-record-workflow.mjs`).

## Postgres MCP (base de datos de DEV)

El MCP `postgres` da acceso directo a la base de datos de DEV. Se puede usar libremente para **explorar y consultar** (listar esquemas/objetos, `SELECT`, `EXPLAIN`, analizar salud/índices), pero se deben respetar estos guardarraíles:

- **Nunca ejecutar `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `DROP`, `ALTER`, `CREATE` ni ninguna otra sentencia que modifique datos o esquema sin confirmación explícita del usuario primero.** Mostrar la sentencia SQL exacta que se va a ejecutar y esperar el visto bueno antes de correrla.
- Tratar DEV como un entorno compartido, no descartable: aunque sea "solo dev", otros pueden depender de sus datos/estado — no asumir que se puede resetear o limpiar sin preguntar.
- Nunca ejecutar sentencias destructivas o de bulk-update "para probar" ni como parte de debugging exploratorio.
- Si una consulta de solo lectura es pesada (full scans en tablas grandes, sin `LIMIT`), preferir acotarla (`LIMIT`, filtros por fecha/id) para no degradar el entorno compartido.
- No usar el MCP de Postgres para leer ni exponer datos de pacientes/PII más allá de lo estrictamente necesario para la tarea en curso; nunca pegar dumps completos de tablas sensibles en la conversación sin necesidad.
- Nunca ejecutar cambios de configuración a nivel de servidor/rol/extensión (`ALTER SYSTEM`, `CREATE EXTENSION`, gestión de roles, etc.) sin confirmación explícita.
- Si una tarea requiere una migración de esquema, se debe hacer a través del flujo normal del backend (migraciones versionadas), no ejecutando DDL suelto vía MCP.
