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
pnpm n8n:dev <cmd>    # Edit n8n workflows of the branch's environment (.n8n-env): envs/sync/list/status/pull/diff/copy/push (see "Entorno de backend de la rama")
pnpm db:mcp <cmd>     # Postgres MCP per environment: up/down/status/config (postgres-core, postgres-ci)
pnpm i18n:check       # Same keys in every src/messages/*.json + same ICU placeholders on changed keys
pnpm i18n:audit       # Same, but checks placeholders on every key
```

**Before committing:** Always run `pnpm typecheck && pnpm lint`. The pre-commit hook (`.githooks/pre-commit`, set by `pnpm install`) regenerates the product map and blocks the commit if an assistant guide broke; when `src/messages/` is staged it also runs `i18n:check --staged` and blocks on missing keys or mismatched placeholders.

## Architecture

Healthcare/dental clinic management SaaS. Next.js 15 App Router + TypeScript strict mode + Tailwind CSS + shadcn/ui.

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
- `scripts/`: **only scripts**, grouped by purpose: `n8n/` (workflow generators + `n8n-dev.mjs`), `db/` (DEV seeds, ad-hoc SQL and `postgres-mcp.mjs`), `env/` (backend environment of the branch + its git checks), `docs/` (`.docx` generators), `knowledge/`, `i18n/`, `videos/`.
- `database/`: Liquibase migrations (`database/scripts/` are applied migrations: don't edit them).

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

## Entorno de backend de la rama

Hay dos entornos de desarrollo, cada uno con su n8n y su base de datos: `dev-core` (el de siempre: los clientes actuales, rama `main` del sync) y `dev-ci` (el del cliente Clínica Imagen, rama `clinica-imagen` del sync). **Cada rama del frontend trabaja contra uno solo**, el que dice su archivo versionado `.n8n-env` en la raíz (sin archivo: `dev-core`). `orden-servicio` tiene `dev-ci`, y toda rama creada desde ella lo hereda. Lógica común: `scripts/env/backend-env.mjs`.

- **n8n:** `pnpm n8n:dev` usa el entorno de la rama. Con `--env`/`N8N_ENV` se puede leer y comparar otro, pero `push`, `create` y `copy` contra un entorno que no es el de la rama se rechazan. `--cross-env` existe para casos excepcionales: usarlo solo si el usuario lo pide.
- **Base de datos:** un MCP por entorno, `postgres-core` (`dev-core`) y `postgres-ci` (`dev-ci`), cada uno con su contenedor (`pnpm db:mcp up|status|config`). La conexión va en `.n8n/<entorno>/.env` (`DATABASE_URI`). Usar siempre el MCP del entorno de la rama. Un hook global (`~/.claude/hooks/backend-env-guard.mjs`) rechaza el del otro entorno, salvo que el último mensaje del usuario nombre ese entorno (`dev-core`/`dev-ci`). Si hace falta consultar el otro, preguntar.
- **Git:** `main` y `test` son siempre `dev-core`. `pre-commit` y `pre-merge-commit` rechazan dejar ahí un `.n8n-env` con otro entorno; `post-merge` avisa si un fast-forward lo coló, y `post-checkout` avisa al cambiar a una rama de otro entorno. Lo que vuelve de `orden-servicio` a `main` vuelve sin su `.n8n-env`.
- **Trabajar en las dos líneas a la vez:** un worktree por línea (p. ej. `orden-servicio` en un worktree al lado del checkout principal). Los datos de `.n8n/` son del checkout principal y se comparten.

## Workflows de n8n (entornos de desarrollo)

Todo cambio en un workflow de n8n (crear, leer para modificar, editar, subir) pasa por `pnpm n8n:dev` (`scripts/n8n/n8n-dev.mjs`, API pública de n8n). No editar workflows a partir de `sync_workflows_invokeia` (es solo la copia diaria/historial) ni de copias viejas.

Hay dos n8n de desarrollo, uno por línea de backend: `dev-core` (el de siempre: los clientes actuales, rama `main` del sync) y `dev-ci` (el del cliente Clínica Imagen, rama `clinica-imagen` del sync). El entorno es el de la rama (ver "Entorno de backend de la rama"); `--env dev-core|dev-ci` o `N8N_ENV` eligen otro solo para leer y comparar. Los nombres viejos `dev`/`next` se rechazan. Cada salida empieza con `[entorno] host` para ver a cuál se está hablando. Un bug de un cliente actual se arregla en `dev-core`; nada de Clínica Imagen se prueba en `dev-core`.

| Comando `pnpm n8n:dev …` | Qué hace |
| --- | --- |
| `envs` | Entornos configurados, su n8n y cuántos workflows hay descargados |
| `sync [filtro] [--archived] [--prune] [--dry-run]` | Baja **todos** los workflows del entorno (nuevos y cambiados en n8n). No pisa cambios locales (los informa, y como CONFLICTO si además cambió el remoto) ni escribe en n8n. Omite archivados salvo `--archived`; `--prune` quita de la copia local los borrados/archivados sin cambios |
| `list [filtro]` | Workflows remotos, marcando el estado de los descargados |
| `status [id\|nombre] [--all]` | Local vs. remoto: al día / remoto más nuevo / editado en local / CONFLICTO (sin id: solo los que no están al día) |
| `pull <id\|nombre> [--force]` | Baja la última versión; no pisa cambios locales sin `--force` (y aun así guarda backup) |
| `diff <id\|nombre> [--remote]` | Mis cambios vs. lo bajado (nodos, parámetros, SQL/código línea a línea, conexiones) |
| `diff <id\|nombre> --vs <otro>` | Copia de este entorno vs. la del otro (por id, o por nombre). Dice si el flujo es igual (el arreglo se copia) o está bifurcado (se rehace a mano). Sin red: hacer `sync` de los dos antes |
| `copy <id\|nombre> [--to <repo>]` | Deja la copia en `n8n-workflows/` del repo/worktree desde el que se ejecuta |
| `push <id\|nombre> --confirm` / `create <archivo> --confirm` | Escribe en n8n; sin `--confirm` solo simula |

Los datos viven en `.n8n/<entorno>/` del **checkout principal** (fuera de git, compartido por todos los worktrees, porque cada n8n es uno solo): `.env` con `N8N_API_URL`/`N8N_API_KEY` de ese n8n, `workflows/` (copia de trabajo), `base/` (lo que vino de n8n), `backups/` y `state.json`. Para dar de alta un entorno basta con crear su `.n8n/<entorno>/.env`. Las variables del proceso no reemplazan las del `.env`, para que un entorno nunca apunte al n8n de otro.

1. **Antes de editar:** elegir el entorno y `status <id|nombre> --env <entorno>`. Si no está descargado o el remoto es más nuevo → `pull`. Si está *editado en local* → avisar de que hay cambios pendientes. Si hay *CONFLICTO* → parar, mostrar `diff --remote` y preguntar; nunca `pull --force` sin que el usuario lo pida.
2. **Editar** solo `.n8n/<entorno>/workflows/*.json`. Conservar ids de nodos, credenciales y `webhookId`; los nodos nuevos llevan un UUID nuevo como `id`.
3. **Dejar la copia en la rama actual:** después de cada edición, `copy <id|nombre>` desde el repo/worktree en uso. Reemplaza en su sitio el archivo del mismo workflow en `n8n-workflows/` (mismo `id`, o mismo nombre si el archivo no tiene `id`) o crea `<nombre-en-kebab>.json`, para que quede registrado en la rama qué workflows se tocaron. Se commitea con el resto de los cambios de la rama; antes, revisar que el JSON no lleve secretos en claro (tokens o keys en nodos Code/HTTP).
4. **Mostrar el `diff` y avisar. Nunca subir** sin que el usuario lo pida explícitamente en su mensaje ("súbelo", "subilo", "push") para ese workflow; una orden vale para ese push. Un hook global (`~/.claude/hooks/n8n-push-guard.mjs`) bloquea `push`/`create --confirm` sin esa orden.
5. Si `push` aborta porque el remoto cambió, no forzar: `diff --remote`, rehacer los cambios sobre la versión nueva (`pull`) y volver a preguntar.
6. **Después de un push**, volver a ejecutar `copy` para que la copia de la rama tenga el `versionId` publicado.
7. **Un arreglo en `dev-core` se lleva a `dev-ci` el mismo día, desde una rama de `dev-ci`** (p. ej. el worktree de `orden-servicio`): `sync` en los dos y `diff <flujo> --vs dev-core`. Si es igual, se aplica el mismo cambio en `dev-ci`; si está bifurcado, se rehace a mano sobre la versión de `dev-ci` guiándose por el diff. Nunca merge de git sobre el JSON.

**Errores traducibles:** todo error que devuelva un workflow lleva un código estable además del texto en español: en los nodos Code `__error_code: 'CODIGO'` (y `__params: { … }` si el texto lleva datos), y el nodo que responde el error suma `error_code: $json.__error_code || null, params: $json.__params || null` al sobre. El texto de cada código va en `ApiErrors.<CODIGO>` de **todos** los `src/messages/*.json` (los `params` son los placeholders ICU); `src/lib/api-error-translation.ts` lo traduce en la capa de API, y si falta muestra el `message` del servidor. Al crear o tocar cualquier workflow que todavía no lo tenga, migrar sus errores en el mismo cambio. `pnpm i18n:api-errors` (también en el pre-commit) falla si un código no tiene texto.

Excepción: los workflows generados no se editan a mano ni se pisan con `copy`. Se cambia el generador y se regeneran: `help-*.json` (`pnpm n8n:help`), `flow-perio-record.json` y `flow-aesthetic-record.json` (`node scripts/n8n/generate-{perio,aesthetic}-record-workflow.mjs`).

## Postgres MCP (bases de datos de desarrollo)

Los MCP `postgres-core` y `postgres-ci` dan acceso directo a la base de cada entorno; se usa el de la rama (ver "Entorno de backend de la rama"). Corren en modo restringido (solo lectura). Se puede usar libremente para **explorar y consultar** (listar esquemas/objetos, `SELECT`, `EXPLAIN`, analizar salud/índices), pero se deben respetar estos guardarraíles:

- **Nunca ejecutar `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `DROP`, `ALTER`, `CREATE` ni ninguna otra sentencia que modifique datos o esquema sin confirmación explícita del usuario primero.** Mostrar la sentencia SQL exacta que se va a ejecutar y esperar el visto bueno antes de correrla.
- Tratar DEV como un entorno compartido, no descartable: aunque sea "solo dev", otros pueden depender de sus datos/estado — no asumir que se puede resetear o limpiar sin preguntar.
- Nunca ejecutar sentencias destructivas o de bulk-update "para probar" ni como parte de debugging exploratorio.
- Si una consulta de solo lectura es pesada (full scans en tablas grandes, sin `LIMIT`), preferir acotarla (`LIMIT`, filtros por fecha/id) para no degradar el entorno compartido.
- No usar el MCP de Postgres para leer ni exponer datos de pacientes/PII más allá de lo estrictamente necesario para la tarea en curso; nunca pegar dumps completos de tablas sensibles en la conversación sin necesidad.
- Nunca ejecutar cambios de configuración a nivel de servidor/rol/extensión (`ALTER SYSTEM`, `CREATE EXTENSION`, gestión de roles, etc.) sin confirmación explícita.
- Si una tarea requiere una migración de esquema, se debe hacer a través del flujo normal del backend (migraciones versionadas), no ejecutando DDL suelto vía MCP.
