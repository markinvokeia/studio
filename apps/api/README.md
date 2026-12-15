# apps/api · backend de Invoke IA

Backend en Python (FastAPI) que reemplaza a los workflows de n8n **ruta por ruta**. Lo que ya está migrado
lo atiende Python; todo lo demás se reenvía a n8n sin cambios (gateway). El plan completo está en
[`docs/backend-migration/`](../../docs/backend-migration/README.md).

## Entorno local

```
navegador ──► front  http://localhost:3000   (pnpm dev:local)
                │  NEXT_PUBLIC_API_URL=http://localhost:8000  (lo único que cambia en el front)
                ▼
             backend http://localhost:8000   (pnpm api:dev)
                ├─ rutas migradas ─► Python ─► base dev-migration (remota, clon de DEV)
                └─ el resto ───────► n8n de DEV (remoto), tal cual ─► base DEV (n8n_project)
```

Lo único remoto son las bases del servidor de DEV (y, mientras dure la migración, el n8n de DEV para lo
no migrado).

### Base de la migración: `dev-migration`

El backend nuevo **no toca DEV**. Trabaja sobre `dev-migration`, un clon de DEV (`n8n_project`) en el mismo
servidor, creado el 14/12/2026:

- `DATABASE_URL` apunta a `dev-migration`: ahí van las revisiones de Alembic, los tests contra base
  (`devdb`), el registro de ejecución (`exec_runs`/`exec_steps`) y el outbox.
- `DEV_DATABASE_URL` apunta a DEV, **solo para leer**: clonarla y comparar. Nunca se migra ni se escribe.
- DEV no tiene ningún objeto de la migración (ni `alembic_version`, ni `outbox`, ni `exec_*`): queda tal
  cual la usa n8n. El clon se marca en `0001` (= el esquema de DEV) y recibe las revisiones.
- **Mismos datos, distinta estructura.** n8n (sobre DEV) y el backend nuevo (sobre el clon) se prueban
  con el mismo juego de datos: la estructura del clon avanza con las revisiones, pero la lógica y los flujos
  tienen que responder igual que en DEV. Por eso:
  - `pnpm test:migration` arranca recreando el clon (`sync`: `pnpm api:db:clone --confirm`, unos 2 min;
    `--skip sync` para no hacerlo). Lo que se haya escrito en el clon se pierde.
  - Toda revisión de Alembic tiene que aplicarse sobre una copia fresca de DEV **conservando los datos**
    (las columnas nuevas llevan valor por defecto o se rellenan desde lo que ya hay).
  - Los casos de paridad que escriben corren el mismo caso en las dos bases y limpian en las dos.

### Primera vez

```bash
brew install uv                       # gestor de Python (instala Python 3.13 solo)
cd apps/api && uv sync                # dependencias
cp .env.example .env                  # y completar: DATABASE_URL (dev-migration), DEV_DATABASE_URL, JWT_SECRET
pnpm api:db:clone --confirm           # si dev-migration todavía no existe o hay que refrescarla
```

### Todos los días

```bash
pnpm api:dev      # backend en :8000 con recarga automática
pnpm dev:local    # front en :3000 apuntando al backend local
pnpm dev          # (alternativa) front apuntando directo a n8n de DEV, como siempre
```

**Cómo ver qué atendió cada llamada:** en la pestaña Red del navegador, cada respuesta del backend trae
`X-Served-By: api` (Python) o `X-Served-By: n8n` (reenviada), y `X-Request-Id` para buscarla en los logs.

**Vuelta atrás por ruta:** la decide el front (cada adaptador de `src/services/legacy-adapters/` se puede
apagar y la página vuelve a llamar a n8n). Las rutas viejas `/webhook/*` siempre van a n8n de DEV.

## Documentación de la API (Swagger)

Con el backend arriba (`pnpm api:dev`):

| URL | Qué es |
| --- | --- |
| http://localhost:8000/_docs | **Swagger UI**: cada ruta migrada con su contrato, el workflow de n8n que reemplaza y el permiso que exige. Botón **Authorize** para pegar el Bearer y probarla desde ahí |
| http://localhost:8000/_redoc | La misma documentación, en formato de lectura (ReDoc) |
| http://localhost:8000/_openapi.json | El contrato OpenAPI (sirve para generar los tipos del front) |
| http://localhost:8000/_gateway/routes | Qué rutas atiende Python y cuáles siguen en n8n |

Solo aparecen las rutas **ya implementadas en Python**. En producción (`APP_ENV=production`) la
documentación se apaga sola, para no publicar el mapa de la API.

## El front y el REST nuevo

- **Contrato:** cada ruta migrada va bajo `/v1` con un `operation_id` con punto (`users.list`).
  `pnpm api:client` vuelca el OpenAPI a `apps/api/openapi.json` y genera los tipos del front
  (`src/services/v1/schema.d.ts`); la suite falla si quedaron viejos.
- **`GET /v1/meta`** lista las operaciones encendidas. El front enciende el adaptador de una ruta vieja
  (`src/services/legacy-adapters/`) solo si su operación figura ahí; contra n8n la ruta no existe y todo
  sigue yendo a `/webhook`.
- **Vuelta atrás por operación:** `V1_DISABLED_OPERATIONS=users.list` en `.env` (la página vuelve a n8n en
  ≤ 5 min, sin tocar el front). En el front, `NEXT_PUBLIC_V1_ADAPTERS=off` es el freno de emergencia.

## CI

`.github/workflows/ci.yml` corre en cada PR y en `main`/`background-migration`, sin secretos ni acceso a DEV:

| Job | Qué corre |
| --- | --- |
| Backend | `ruff check` (incluye `S608` y `DTZ`), `ruff format --check`, `mypy src`, `pytest` (unitarios, contrato y migraciones con testcontainers; los `devdb` se saltean) |
| Front | `next typegen`, `typecheck`, `lint` (0 errores), `test:unit`, `knowledge:check`, `i18n:check` |
| Cliente /v1 | `pnpm api:client --check`: el OpenAPI y los tipos del front están al día |

**Contrato (`tests/contract`, Schemathesis):** genera pedidos válidos e inválidos para cada ruta `/v1` y
verifica la respuesta contra el OpenAPI (sin 5xx, esquema, cabeceras HTTP como `Allow` en un 405). Cada
ruta nueva entra sola. Lo que necesita DEV (paridad, `devdb`, E2E) sigue en `pnpm test:migration`.

## Integraciones (puertos)

El negocio no llama a Gmail, YCloud o Gotenberg directo: pide un **puerto** (`core/ports`) al registro
(`integrations/registry.py`) y no sabe quién lo atiende.

| Puerto | Interfaz | Adaptador real |
| --- | --- | --- |
| Correo | `EmailSender.send` | Llega con el primer módulo que mande correo (ola 7) |
| Mensajería | `MessagingChannel.send` + `verify_webhook` | WhatsApp/Telegram (olas 10–11) |
| Archivos | `FileStorage.put/get/delete` | Drive (ola 6) |
| PDF | `PdfRenderer.render_html` | Gotenberg (ola 7) |
| Calendario | `CalendarProvider.upsert_event/delete_event/list_changes` | Google Calendar (ola 5) |
| LLM y transcripción | `TextGenerator.complete(perfil, …)`, `Transcriber.transcribe` | Capa `ai/` (ola 11) |
| Eventos en vivo | `EventPusher.push` | **Event Pusher** (`integrations/event_pusher.py`), el mismo de n8n |

- `INTEGRATIONS_MODE=fake` (por defecto en local) usa versiones en memoria (`integrations/fake`) que
  guardan lo que se les pide; `real` usa los adaptadores reales. En tests: `with registry.use(Port.X, fake): …`.
- Los eventos en vivo se publican con `core.events.publish(uow, …)`: van al outbox en la misma transacción
  y el worker los manda después del commit (handler `events.push`).
- Los adaptadores HTTP heredan de `integrations/http.py`: timeout, reintentos solo de lo idempotente y un
  paso en `exec_steps` por llamada (`<proveedor>.<operación>`, estado e intentos; sin secretos).
- `tests/unit/test_architecture.py` frena dependencias prohibidas: `core` no importa de `integrations` ni
  de `modules`, e `integrations` no importa de `modules`.

## Worker, Redis y outbox

| Comando | Qué hace |
| --- | --- |
| `pnpm infra:up` / `infra:down` | Redis local en Docker (`docker-compose.dev.yml`). Sin Docker: `brew install redis` y `redis-server --bind 127.0.0.1` |
| `pnpm api:worker` | Worker de Taskiq: procesa el outbox y los jobs |
| `pnpm api:scheduler` | Dispara los crons (por ahora, el barrido del outbox cada minuto). **Una sola instancia** |

`REDIS_URL` en `apps/api/.env`. Sin Redis la API sigue funcionando (`/_health/ready` muestra `redis: degraded`)
y el outbox espera en Postgres hasta que el worker vuelve.

**Outbox:** los efectos externos (correos, WhatsApp, eventos) se guardan con `outbox.add(session, kind, payload,
idempotency_key=…)` dentro de la transacción del negocio y se despachan con `outbox.kick(id)` después del
commit. Cada tipo tiene su handler en `src/invokeia/handlers/`. Para probar el circuito: `system.echo`.

## Seguridad: token y permisos por endpoint

Todo endpoint bajo `/v1` declara qué exige, y **la app no arranca** si alguno no declaró nada
(`core/security/auth.py`, doc 03 §3):

```python
CanListUsers = Annotated[Principal, Depends(require(Perm.USERS_VIEW_LIST))]

@router.get("/users", operation_id="users.list")
async def list_users(user: CanListUsers): ...           # permiso (mode="any" para cualquiera de varios)

@router.get("/auth/me", operation_id="auth.me")
async def me(user: CurrentUser): ...                     # solo sesión válida

@router.get("/public/clinic", operation_id="public.clinic")
@public("Landing del portal, sin datos personales")      # público, con motivo
async def clinic(): ...
```

- **Token:** el mismo JWT que emite n8n, verificado con `JWT_SECRET` (el de la credencial «JWT Auth account»).
  Solo HS256. Los tokens de n8n no traen `exp` y n8n no los vence: acá vencen a `iat + expiresIn` (24 h).
- **Permisos efectivos:** los de los roles activos del usuario, si el usuario está activo, leídos de la base
  con caché de `AUTH_CACHE_SECONDS` (30 s). El token que figura en `token_blacklist` (logout) no vale.
- **Respuestas:** 401 sin sesión válida (`auth.missing_token`, `auth.invalid_token`, `auth.token_expired`,
  `auth.token_revoked`, `auth.user_inactive`) y 403 sin permiso (`auth.forbidden`, con `details.missing`).
- **OpenAPI:** cada ruta muestra el candado, el permiso exigido (`x-permissions`) o el motivo de lo público.
- **Catálogo:** `Perm` se genera desde `packages/permissions/catalog.json` con `pnpm api:perms`; nunca a mano.

## Núcleo: contexto, transacción, errores y registro de ejecución

- **Contexto** (`core/context.py`): cada request tiene `request_id`, `tenant_id` (por ahora `DEFAULT_TENANT_ID`),
  usuario y sesión (los completa la autenticación) e IP.
- **Transacción** (`core/db.py::UnitOfWork`): `async with UnitOfWork(session) as uow:` abre la transacción,
  setea el actor y el tenant para los triggers de auditoría, hace rollback si algo falla y despacha el
  outbox (`await uow.outbox("email.send", {...})`) solo después del commit. Los servicios no hacen commit.
- **Errores** (`core/errors.py`): RFC 9457 (`application/problem+json`) con `code` estable y `request_id`;
  validación = 422 con `errors[]`. Lleva también `message` (= `detail`) mientras `api.ts` lo lea.
- **Registro de ejecución** (`core/execution.py`): `@flow("<workflow de n8n>")` en el caso de uso y
  `async with step("<nodo de n8n>")` por cada paso. Se guarda en `exec_runs` / `exec_steps` con una conexión
  aparte (sobrevive al rollback), con datos sensibles enmascarados. Para ver qué pasó en un request:
  `SELECT * FROM exec_steps WHERE run_id = '<X-Request-Id>' ORDER BY seq`.

## Migraciones de esquema (Alembic)

Desde el 14/12/2026 el esquema se versiona con Alembic (reemplaza a Liquibase y a `database/scripts`).

| Comando | Qué hace |
| --- | --- |
| `pnpm api:migration:new "agrega zona horaria a sedes"` | Crea una revisión nueva en `migrations/versions/` |
| `cd apps/api && uv run alembic upgrade head --sql` | Muestra el SQL exacto sin aplicarlo (para revisarlo antes) |
| `pnpm api:migrate` | Aplica las revisiones pendientes a la base de `DATABASE_URL` (`dev-migration`) |
| `pnpm api:db:clone --confirm` | Recrea `dev-migration` copiando DEV y le aplica las revisiones |
| `cd apps/api && uv run alembic current` | En qué revisión está la base |

- **`0001`** es el esquema de DEV al 14/12/2026 (`migrations/baseline/0001_dev_schema.sql`, volcado con
  `pg_dump`). En una base vacía lo crea entero; DEV y las bases de clientes se marcan con `alembic stamp 0001`.
- Toda revisión nueva tiene `upgrade` y `downgrade`. El test `tests/integration/test_migrations.py`
  (necesita Docker) crea una base vacía, aplica todo y prueba que cada revisión baja y vuelve a subir.
- Las revisiones se aplican en `dev-migration`, nunca en DEV. Igual se muestra el SQL antes de aplicar:
  `dev-migration` también está en el servidor compartido.

## Pruebas

| Comando | Qué prueba | Necesita |
| --- | --- | --- |
| `pnpm api:test` | Unitarias e integración (sin red; n8n simulado) | — |
| `pnpm api:parity` | **Paridad**: el mismo pedido a n8n de DEV y al backend local; misma respuesta (estado, tipo y cuerpo, o hash de los bytes) | `pnpm api:dev` levantado, red |
| `pnpm test:e2e:local` | Los E2E de Playwright de siempre, con el front apuntando al backend local | `pnpm dev:local` y `pnpm api:dev` |
| `pnpm api:check` | ruff (lint y formato) y mypy estricto | — |

Marcadores de pytest: `integration` (necesita Docker; se saltea sin Docker), `devdb` (usa `dev-migration` o
`TEST_DATABASE_URL`; cada test borra lo que crea) y `parity` (n8n DEV ↔ local; solo con `pnpm api:parity`).

### La suite completa

```bash
pnpm test:migration -- --label <etapa>     # p. ej. 04-auth
pnpm test:migration -- --skip e2e          # pasos: check, unit, parity, e2e
```

Corre en orden calidad (ruff, mypy), unitarias, paridad y los E2E de la migración en modo local, y deja
`parity-reports/<etapa>-suite.md` (resumen), `<etapa>.md` (paridad caso por caso), `<etapa>.playwright.json`
(Playwright, no se versiona) y `<etapa>.junit.xml` (JUnit, no se versiona). Falla si hay una diferencia de paridad, un unitario roto o un
E2E que falla y **no** está en la lista de fallas conocidas.

**Qué tests forman la suite** (todo versionado, se puede correr cuando se quiera):

| Dónde | Qué |
| --- | --- |
| `apps/api/tests/unit/` | Unitarios del backend (sin red) |
| `apps/api/tests/parity/cases.py` | Casos de paridad n8n ↔ local: uno por cada pedido probado |
| `e2e/migration-suite.json` | Specs de Playwright de la suite y **fallas conocidas** (preexistentes, verificadas contra n8n, con su causa) |
| `e2e/tests/backend/` | Specs propios de la migración (el front solo habla con el backend local) |

Los resultados de cada etapa se cargan además en la planilla
[Tests-Backend](https://docs.google.com/spreadsheets/d/1N4N2muSRVbI0JbD5tF-9d9p5Y-sSg7U15AzNt9QjNbE/edit)
(pestañas Resumen, Paridad, E2E y Unitarios).

**Credenciales de prueba:** `E2E_TOKEN` en `.env.local` de la raíz (no se versiona) hace que Playwright y la
paridad usen ese token en vez de loguearse; si no está, usan `E2E_USER` / `E2E_PASS`.

### Paridad

Los casos están en `tests/parity/cases.py`. Cada uno es un pedido (método, ruta, cuerpo, query, con o sin
token del usuario E2E). El comparador:

- Compara estado HTTP, `content-type` y el cuerpo JSON campo por campo (o el hash si es binario).
- `volatile`: campos que cambian en cada llamada (un token recién firmado); se comparan solo por tipo.
- `intentional`: **diferencias a propósito** (por ejemplo, el login ya no devuelve el hash de la contraseña),
  cada una con su motivo. No cuentan como falla, pero quedan en el reporte, y si la diferencia declarada no
  aparece, el caso falla.
- Solo pedidos que **no escriben** en DEV, salvo casos que dejan la base como la encontraron.

`PARITY_LABEL=<etapa> pnpm api:parity` deja el reporte en `parity-reports/<etapa>.md` y `.json`. Cada
commit de la migración incluye su reporte, que además se copia a la planilla de seguimiento en la nube.

## Estructura

```
src/invokeia/
├── main.py            # app: rutas migradas bajo /webhook + ruta comodín del gateway al final
├── settings.py        # única lectura de variables de entorno
├── core/              # contexto del request, logs JSON, errores con la forma del front, base de datos
└── gateway/           # reenvío a n8n y middleware (request_id, X-Served-By, vuelta atrás)
tests/
├── unit/              # sin red
└── parity/            # n8n DEV ↔ local
parity-reports/        # un reporte por etapa (se versiona)
```
