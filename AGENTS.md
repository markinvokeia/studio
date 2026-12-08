# AGENTS.md

Instrucciones para cualquier agente que trabaje en este repositorio (Claude Code, Codex u otros). Es la única fuente: `CLAUDE.md` solo lo importa (`@AGENTS.md`) y agrega lo propio de Claude Code. Cualquier instrucción general del repo se cambia **acá**.

SaaS de gestión de clínicas médicas y odontológicas. Next.js 15 App Router (React 18, TypeScript estricto), Tailwind **v3** + shadcn/ui. Una sola app de Next, sin monorepo. Node 22.13+ y pnpm 11 (`engine-strict`); `.nvmrc` dice 20 y está desactualizado. `README.md` es el boilerplate de Firebase Studio: la documentación real está en `docs/`.

**Librerías principales:** React Hook Form + Zod, next-intl, Google Genkit, Recharts, Radix UI, Zustand, next-themes, date-fns, Firebase.

## Comandos

```bash
pnpm dev               # servidor de desarrollo en 0.0.0.0:3000
pnpm typecheck         # tsc --noEmit
pnpm lint              # ESLint (flat config)
pnpm build             # build de producción (NO verifica tipos ni lint, ver abajo)
pnpm test:e2e          # suite de Playwright (test:e2e:ui modo UI, test:e2e:report informe)
pnpm knowledge:build   # regenera el mapa del producto del asistente (src/generated/help-catalog*.json)
pnpm knowledge:check   # falla si el mapa está desactualizado, si una guía apunta a una ruta/help id inexistente o le falta la versión en inglés
pnpm i18n:check        # mismas claves en todos los src/messages/*.json y mismos placeholders ICU en las claves cambiadas
pnpm i18n:audit        # lo mismo, pero revisa los placeholders de todas las claves
pnpm i18n:api-errors   # todo error_code de los workflows tiene texto en ApiErrors.* de todos los locales
pnpm n8n:help          # regenera n8n-workflows/help-*.json (nunca editarlos a mano)
pnpm n8n:dev <cmd>     # workflows del n8n de DEV: list/status/pull/diff/copy/push (ver «Workflows de n8n»)
pnpm db:query "…"      # consultas de solo lectura a la base de DEV (ver «Base de datos de DEV»)
pnpm genkit:dev        # flujos de IA de Genkit (src/ai)
```

**Antes de commitear:** siempre `pnpm typecheck && pnpm lint`. **`pnpm build` no sirve como verificación:** `next.config.ts` tiene `typescript.ignoreBuildErrors` y `eslint.ignoreDuringBuilds`, así que pasa aunque haya errores de tipos o de lint.

`pnpm install` configura `core.hooksPath=.githooks`. El pre-commit:

- regenera `src/generated/help-catalog*.json` cuando hay cambios en `src/`, `knowledge/` o `scripts/knowledge/`, y bloquea el commit si una guía apunta a una ruta o help id inexistente o le falta su versión en inglés;
- con `src/messages/` en el stage, corre `i18n:check --staged` y bloquea si faltan claves o no coinciden los placeholders;
- corre `i18n:api-errors`.

`git commit --no-verify` solo en una emergencia, y después `pnpm knowledge:build`.

## Arquitectura

```
src/
├── app/[locale]/          # páginas del App Router, todas bajo el locale
├── app/api/               # las únicas rutas de servidor: algunos proxies/helpers
├── components/
│   ├── ui/                # primitivas de shadcn/ui
│   └── [feature]/         # componentes por funcionalidad
├── context/               # AuthContext, AlertNotificationsContext
├── hooks/                 # hooks propios (useAuth, usePermissions, use-async-action…)
├── stores/                # stores de Zustand para estado compartido entre componentes
├── services/api.ts        # cliente HTTP centralizado
├── lib/
│   ├── types.ts           # todos los tipos compartidos (~5,6k líneas: buscar en él, no leerlo entero)
│   ├── runtime-config.ts  # getters de las variables de entorno
│   ├── permissions.ts     # utilidades de filtrado por permisos
│   ├── currency.ts        # formato de dinero
│   └── utils.ts           # cn(), fechas…
├── constants/
│   ├── routes.ts          # todos los endpoints de la API (API_ROUTES)
│   └── permissions.ts     # códigos de permiso
├── config/nav.ts          # menú de navegación con sus guardas de permisos
├── ai/                    # flujos de Google Genkit (separados de n8n)
└── messages/              # en.json, es.json, es-ES.json + overrides/<cliente>/
```

- **El backend es n8n, no Next.** La app nunca habla con Postgres: navegador → n8n → Postgres. El SQL y la lógica de negocio viven en los workflows exportados en `n8n-workflows/*.json`.
- `src/services/*` llaman a `api` (`src/services/api.ts`), que antepone `getWebhookBaseUrl()` (`${getApiUrl()}/webhook`) y agrega `Authorization: Bearer <token de localStorage>`. `NEXT_PUBLIC_API_URL` **no** debe terminar en `/webhook`.
- El orden de argumentos de `api` es fácil de confundir: `api.get(endpoint, query?, params?, options?)` (la query es el 2.º argumento y los parámetros de ruta `:id` el 3.º). Mutaciones: `api.post(endpoint, data, params?, query?, options?)`.
- Nunca escribir endpoints a mano: usar `API_ROUTES` de `src/constants/routes.ts`. Las respuestas no tienen una forma uniforme: normalizarlas con `normalizeApiResponse()` de `src/lib/api-utils.ts`.

Fuera de `src/`, cada tipo de archivo tiene un solo lugar. Mantenerlo así al agregar archivos:

- `n8n-workflows/`: **solo JSON de workflows de n8n, sin subcarpetas**, con nombre `<nombre-del-workflow-en-kebab>.json`. Los archivos viejos conservan sus nombres (`flow-*.json`, etc.).
- `docs/`: **solo documentación** (`.md` y los documentos `.docx`/`.xlsx`). Nada de workflows, SQL ni scripts. Las notas por endpoint de n8n van en `docs/n8n/`.
- `scripts/`: **solo scripts**, agrupados por propósito: `n8n/` (generadores de workflows + `n8n-dev.mjs`), `db/` (`db-query.mjs`, seeds de DEV y SQL suelto), `docs/` (generadores de `.docx`), `knowledge/`, `i18n/`, `videos/`.
- `database/`: migraciones (ver «Base de datos»).

## Variables de entorno

Las variables se inyectan **en tiempo de ejecución**, no en el build: el Server Component `src/app/[locale]/layout.tsx` escribe `window.__INVOKEIA_RUNTIME_CONFIG__` en un `<script>`. Leer [`docs/runtime-config.md`](docs/runtime-config.md) antes de tocarlas.

- En el código de la app, usar siempre los getters de `src/lib/runtime-config.ts` (`getApiUrl`, `getLicenseKey`…), **nunca** `process.env` ni `NEXT_PUBLIC_*`. Los únicos que las leen directamente son `runtime-config.ts`, `src/i18n.ts` (`NEXT_PUBLIC_CLIENT_ID` en el servidor) y `src/app/[locale]/layout.tsx`.
- Agregar una variable implica actualizar `RuntimeConfig`, el getter, el layout y `docs/runtime-config.md`.
- Si falta `NEXT_PUBLIC_API_URL`, `getApiUrl()` usa un host de n8n fijo en el código: verificar contra qué backend se trabaja antes de hacer cambios de datos.

## Autenticación y permisos

`AuthContext` (`src/context/AuthContext.tsx`) guarda el JWT, el usuario y sus roles en `localStorage`, y expone la sesión de caja activa y la sede activa (cargadas desde la API). Los permisos se comprueban por código, no por nombre de rol:

- `usePermissions()` (`src/hooks/usePermissions.ts`) → `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `canAccess`; los códigos están en `src/constants/permissions.ts`.
- `<Can>` para mostrar u ocultar UI, `<PrivateRoute>` para proteger una página, `<RoutePermissionGuard>` en un `layout.tsx` hoja cuando una sección tiene varias páginas con permisos distintos.
- El menú lateral se filtra por permisos en tiempo de ejecución: las entradas nuevas van en `src/config/nav.ts` con su `requiredPermission`/`requiredAnyPermission`.
- El portal del paciente (`/patient-login`, `/my-profile`) usa un JWT de paciente y `usePatientPortal`: no ponerle guardas de personal.
- **Al agregar páginas, botones o cualquier UI con control de acceso:** cargar y seguir la skill `permissions-protection`.

## Internacionalización

Todas las rutas están bajo `[locale]/`. Los locales están en `src/i18n.ts`: `en` (inglés), `es` (español rioplatense/LatAm, Uruguay) y `es-ES` (castellano de España). Usar `useTranslations()` de next-intl.

**Al agregar o cambiar traducciones, actualizar todos los archivos, nunca solo uno o dos:** todos los `src/messages/*.json` (hoy `en.json`, `es.json` y `es-ES.json`), con la misma ruta de clave y los mismos placeholders ICU (`{name}`, `{count, plural, ...}`). Antes de terminar, comprobar que los archivos base tienen exactamente las mismas claves (`pnpm i18n:check`).

- `es.json` usa el registro rioplatense/LatAm que ya tiene el archivo.
- `es-ES.json` usa castellano con **tú** (sin voseo ni usted): `Introduce`, `Selecciona`, `Inténtalo de nuevo`, `¿Seguro que quieres…?`, `Se ha producido un error`, `añadir`, `importe`, `reservar`.
- **Overrides por cliente:** un cliente puede cambiar claves concretas en `src/messages/overrides/<NEXT_PUBLIC_CLIENT_ID>/<locale>.json` (archivo parcial: solo las claves cambiadas; el resto sale del base). `src/i18n.ts` fusiona el base con el override. Si el override ya tiene la clave que cambiás, actualizarla en todos los locales de ese cliente. Ver [`docs/i18n-overrides.md`](docs/i18n-overrides.md).
- Los tests E2E comprueban textos en español de `es.json`: cambiar un texto en español puede requerir actualizar tests.

## Fechas y dinero

- Las fechas y zonas horarias son una fuente habitual de errores. Usar los helpers de `src/lib/utils.ts`: `formatDateTime` (timestamps de la API; quita la `Z`), `formatUtcDateTime` (timestamps UTC generados por la base), `formatDisplayDate`, `formatDate`, `formatHolidayDate` y `toLocalISOString`. Nunca `new Date(iso).toLocale*`, `parseISO` con `Z` ni `toISOString()` en lo que se envía a la API. Detalles en la skill `date-formatting`.
- Dinero: `formatMoney` / `formatMoneyCompact` / `formatMultiCurrency` de `src/lib/currency.ts`. `fmtMoney` / `fmtMultiCurrency` de `utils.ts` están deprecados.

## Asistente guiado y mapa del producto

Un asistente dentro de la app (`src/components/help/`) guía el onboarding y ejecuta guías paso a paso que abren diálogos y completan formularios, dejando siempre el OK final al usuario. Se genera a partir del código más conocimiento escrito a mano en `knowledge/`. Al agregar o cambiar una página, formulario, botón, tab o ítem del menú:

1. Asegurar que exista el `data-help-id`. Las primitivas de UI (`FormField`, `Button type="submit"`, la barra de `DataTable`, tabs, diálogos de confirmación) emiten `<scope>.<kind>.<name>` solas; poner ids literales solo en el resto.
2. Actualizar la ficha de la pantalla (`knowledge/screens/<scope>.json`) y las guías afectadas (`knowledge/use-cases/<id>.json`) **y los mismos archivos en `knowledge/en/`**, en el mismo commit.
3. Correr `pnpm knowledge:build` (el pre-commit también lo hace). `src/generated/help-catalog*.json` se commitea.

Nunca renombrar un help id publicado ni el `name` de un `FormField` que use una guía sin actualizar la guía. Los pasos nuevos del onboarding también necesitan el mismo id en `help_onboarding_compute()` (una migración SQL en `database/scripts/`). Cargar la skill `help-catalog`; referencia completa en [`docs/onboarding-asistente.md`](docs/onboarding-asistente.md).

La mascota de `src/components/invoke-mascot` es una librería de diseño copiada tal cual, con `refs`/`Date.now` en el render a propósito y excepciones de ESLint: no refactorizarla.

## Convenciones de código

### TypeScript

- `interface` para formas de objetos, `type` para primitivos y uniones; preferir uniones a enums.
- Todos los tipos compartidos van en `src/lib/types.ts`.

### Componentes

- Los componentes interactivos llevan `'use client'`.
- Los componentes de UI reutilizables usan `React.forwardRef` + `displayName`.
- Clases condicionales con `cn()` de `@/lib/utils`.
- **Tailwind es v3**, configurado en `tailwind.config.ts` con variables CSS en `src/app/globals.css`: no aplicar la configuración de Tailwind v4. Tokens y patrones de componentes: skill `ui-design-system`.

### Orden de imports (con una línea en blanco entre grupos)

1. React y librerías externas
2. `@/components/ui/*`
3. `@/components/*` (componentes de funcionalidad)
4. Hooks, utilidades, servicios
5. Tipos, constantes, configuración

### Nombres

- Componentes y tipos: `PascalCase`
- Archivos: `kebab-case` (algunos hooks y servicios viejos están en camelCase; los nuevos no)
- Funciones y variables: `camelCase`
- Constantes: `SCREAMING_SNAKE_CASE`
- Hooks: prefijo `use`

### Formularios

Solo React Hook Form + Zod. Primero el schema; el tipo sale de `z.infer<typeof schema>`.

### Llamadas al backend

Toda mutación usa `useAsyncAction`/`useKeyedAsyncAction` (`src/hooks/use-async-action.ts`) junto con `<Button loading>`, y pasa a `api.*` `REQUEST_TIMEOUT_MS.mutation` (30 s) o `.longRunning` (300 s). Ante un timeout, refrescar en lugar de reintentar a ciegas: el backend puede haberlo aplicado. Detalles en la skill `ux-interaction-patterns`.

## Skills

Están en `.claude/skills/`, y casi todas también en `.agents/skills/` para otros agentes (`help-catalog` solo existe en `.claude/skills/`: los demás agentes pueden leer su `SKILL.md` directamente). Cargarlas cuando corresponda:

| Skill | Cuándo |
| ------- | ------ |
| `permissions-protection` | Cualquier control de acceso o UI condicional por permisos |
| `date-formatting` | Siempre que una fecha o fecha-hora se lea, se muestre o se envíe al backend |
| `ux-interaction-patterns` | Cualquier botón, formulario, diálogo, acción de fila o fetch que hable con el backend (bloqueo mientras está en curso, timeouts, estados de carga/error/vacío) |
| `help-catalog` | Agregar o cambiar una página, formulario, botón, tab o ítem del menú, o escribir una guía del asistente (help ids, fichas de pantalla, casos de uso, onboarding) |
| `ui-design-system` | Crear componentes, migrar páginas al nuevo diseño, paneles de detalle, tabs verticales |

## Base de datos

- Las migraciones actuales son SQL plano en `database/scripts/NNN_AAAAMMDD_nombre.sql`: `BEGIN … COMMIT`, idempotentes, y se registran en `db_migrations` (`ON CONFLICT (script_name) DO UPDATE`). Usar el siguiente número libre (mirar `database/scripts/`). Las migraciones ya aplicadas no se editan. Cuando el cambio va con un workflow de n8n, se aplica el SQL antes de importar el workflow.
- Esta rama es la línea de Clínica Imagen: su numeración de migraciones es propia. Una migración que viene de la otra línea (core) se adapta y se renumera acá, nunca se copia ni se mergea tal cual.
- El setup de Liquibase (`pnpm db:setup|baseline|snapshot|migrate|rollback`, `database/changelogs/`) es heredado y está desincronizado: `changelog-master.xml` incluye `scripts/metadata/` y `scripts/seed/`, que no existen, y **no** incluye `database/scripts/`. `pnpm db:migrate` no aplica el SQL nuevo.

## Base de datos de DEV (`pnpm db:query`)

En esta línea (Clínica Imagen) no hay MCP de Postgres: la base no está expuesta y se consulta por SSH con `pnpm db:query` (`scripts/db/db-query.mjs`), que ejecuta `ssh <host> docker exec -i <contenedor> psql …` con el SQL por stdin.

```bash
pnpm db:query --check                         # a qué base llega
pnpm db:query "SELECT … LIMIT 20"             # tabla (también: --csv, --json para una sola consulta)
pnpm db:query -f consulta.sql                 # o por stdin
pnpm db:query --timeout 120 "EXPLAIN ANALYZE SELECT …"   # por defecto 30 s
```

La conexión está en el mismo `.n8n/.env` que usa `pnpm n8n:dev` (el del worktree si tiene uno), así base y n8n son siempre del mismo entorno: `DB_SSH_HOST` (`usuario@ip` o alias de `~/.ssh/config`), `DB_SSH_KEY` y `DB_SSH_PORT` opcionales, `DB_CONTAINER`, `DB_USER`, `DB_NAME`. Cada ejecución muestra contra qué base trabaja.

**Es solo lectura y no tiene modo escritura.** Rechaza todo lo que no empiece por `SELECT`/`WITH`/`EXPLAIN`/`SHOW`/`VALUES`/`TABLE`, los comandos de psql (`\…`), `SELECT … INTO`/`FOR UPDATE` y las funciones con efectos (`pg_terminate_backend`, `set_config`, `nextval`, `dblink`…); lo que pasa corre en `BEGIN READ ONLY … ROLLBACK` con `default_transaction_read_only=on`. El usuario de la base sí puede escribir: no buscar formas de saltarse el script (ni `ssh` + `psql` a mano). Respetar además estos guardarraíles:

- **Cualquier cambio de datos o esquema (`INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, DDL) queda fuera de este script:** mostrar el SQL exacto y esperar a que el usuario lo aplique o indique cómo, nunca improvisar otra vía.
- Tratar DEV como un entorno compartido, no descartable: aunque sea "solo dev", otros pueden depender de sus datos/estado — no asumir que se puede resetear o limpiar sin preguntar.
- Nunca ejecutar sentencias destructivas o de bulk-update "para probar" ni como parte de debugging exploratorio.
- Si una consulta de solo lectura es pesada (full scans en tablas grandes, sin `LIMIT`), preferir acotarla (`LIMIT`, filtros por fecha/id) para no degradar el entorno compartido.
- No usar `db:query` para leer ni exponer datos de pacientes/PII más allá de lo estrictamente necesario para la tarea en curso; nunca pegar dumps completos de tablas sensibles en la conversación sin necesidad.
- Nunca ejecutar cambios de configuración a nivel de servidor/rol/extensión (`ALTER SYSTEM`, `CREATE EXTENSION`, gestión de roles, etc.) sin confirmación explícita.
- Si una tarea requiere una migración de esquema, se debe hacer a través del flujo normal del backend (migraciones versionadas), no ejecutando DDL suelto.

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

Los datos viven en `.n8n/` del **checkout principal** (fuera de git, compartido por todos los worktrees, porque el n8n de DEV es uno solo): `.env` con `N8N_API_URL`/`N8N_API_KEY`, `workflows/` (copia de trabajo), `base/` (lo que vino de n8n), `backups/` y `state.json`. Excepción: un worktree que trabaja contra otro n8n (p. ej. el de Clínica Imagen) tiene su propio `.n8n/.env`, y entonces todo sale del `.n8n/` de ese worktree. Cada comando muestra al empezar contra qué servidor y con qué `.n8n/` trabaja: revisarlo antes de un `push`.

1. **Antes de editar:** `status <id|nombre>`. Si no está descargado o el remoto es más nuevo → `pull`. Si está *editado en local* → avisar de que hay cambios pendientes. Si hay *CONFLICTO* → parar, mostrar `diff --remote` y preguntar; nunca `pull --force` sin que el usuario lo pida.
2. **Editar** solo `.n8n/workflows/*.json`. Conservar ids de nodos, credenciales y `webhookId`; los nodos nuevos llevan un UUID nuevo como `id`.
3. **Dejar la copia en la rama actual:** después de cada edición, `copy <id|nombre>` desde el repo/worktree en uso. Reemplaza en su sitio el archivo del mismo workflow en `n8n-workflows/` (mismo `id`, o mismo nombre si el archivo no tiene `id`) o crea `<nombre-en-kebab>.json`, para que quede registrado en la rama qué workflows se tocaron. Se commitea con el resto de los cambios de la rama; antes, revisar que el JSON no lleve secretos en claro (tokens o keys en nodos Code/HTTP).
4. **Mostrar el `diff` y avisar. Nunca subir** sin que el usuario lo pida explícitamente en su mensaje ("súbelo", "subilo", "push") para ese workflow; una orden vale para ese push. En Claude Code, un hook global (`~/.claude/hooks/n8n-push-guard.mjs`) bloquea `push`/`create --confirm` sin esa orden.
5. Si `push` aborta porque el remoto cambió, no forzar: `diff --remote`, rehacer los cambios sobre la versión nueva (`pull`) y volver a preguntar.
6. **Después de un push**, volver a ejecutar `copy` para que la copia de la rama tenga el `versionId` publicado.

**Errores traducibles:** todo error que devuelva un workflow lleva un código estable además del texto en español: en los nodos Code `__error_code: 'CODIGO'` (y `__params: { … }` si el texto lleva datos), y el nodo que responde el error suma `error_code: $json.__error_code || null, params: $json.__params || null` al sobre. El texto de cada código va en `ApiErrors.<CODIGO>` de **todos** los `src/messages/*.json` (los `params` son los placeholders ICU); `src/lib/api-error-translation.ts` lo traduce en la capa de API, y si falta muestra el `message` del servidor. Al crear o tocar cualquier workflow que todavía no lo tenga, migrar sus errores en el mismo cambio. `pnpm i18n:api-errors` (también en el pre-commit) falla si un código no tiene texto.

Excepción: los workflows generados no se editan a mano ni se pisan con `copy`. Se cambia el generador y se regeneran: `help-*.json` (`pnpm n8n:help`), `flow-perio-record.json` y `flow-aesthetic-record.json` (`node scripts/n8n/generate-{perio,aesthetic}-record-workflow.mjs`).

## Tests

Solo Playwright (`e2e/`); no hay runner de tests unitarios.

- `.env.local` debe definir `E2E_USER` y `E2E_PASS`; `playwright.config.ts` lo carga. La URL base es `E2E_BASE_URL` (por defecto `http://localhost:3000`) + `/es`.
- El proyecto `setup` inicia sesión y guarda `e2e/.auth/user.json`; `chromium` y `mobile-chrome` dependen de él. Corre con 1 worker y los tests no son totalmente paralelos.
- El webServer usa `npm run dev` (no pnpm) y reutiliza un servidor ya levantado en local.
- Los tests van contra el backend real de n8n y los datos compartidos de DEV: crean, editan y borran registros. No correr la suite completa contra producción.
- Un solo spec: `pnpm test:e2e e2e/tests/patients/patients.spec.ts`; filtrar con `-g "..."`.
- Regresión de guías: `e2e/tests/help/help-guides.spec.ts`. `pnpm videos:record` maneja la app real y por defecto pulsa el OK final (escribe datos reales): usar `HELP_VIDEO_NO_CONFIRM=1` salvo que sea lo que se quiere.
