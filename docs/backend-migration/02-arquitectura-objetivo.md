# 02 · Arquitectura objetivo

## 1. Monorepo

Un solo repositorio con el front, el backend, la base y las herramientas, para que un cambio de contrato (ruta, tipo, permiso) se haga en un solo PR y se pruebe de punta a punta.

```
invokeia/
├── apps/
│   ├── web/                  # El Next.js actual (este repo, movido tal cual)
│   └── api/                  # Backend Python: API, worker y scheduler (un paquete, tres entradas)
├── packages/
│   ├── permissions/          # Catálogo único de permisos (JSON) → genera TS y Python
│   ├── contracts/            # Tipos TS generados desde el OpenAPI del backend
│   └── help-catalog/         # Mapa del producto (hoy src/generated + knowledge/), lo leen web y api
├── database/                 # Liquibase (sigue siendo la única fuente del esquema)
├── legacy/
│   ├── n8n-workflows/        # Workflows editados en DEV (hoy n8n-workflows/)
│   └── n8n-sync/             # Copia diaria (hoy sync_workflows_invokeia), solo lectura, como submódulo
├── tools/
│   ├── migration/            # Inventario, grabador de respuestas doradas, comparador de shadow
│   └── …                     # Los scripts actuales (knowledge, i18n, n8n, videos)
├── docs/
├── deploy/                   # docker-compose, Ansible y manifiestos (hoy en n8n_invokeia_deploy)
├── pnpm-workspace.yaml       # Workspaces JS
└── pyproject.toml            # Workspace uv (Python)
```

**Herramientas.** pnpm workspaces para JS y **uv** (con workspace) para Python. Una tarea común (`make` o `just`) para `dev`, `test`, `lint` y `typecheck` de todo. La CI de GitHub Actions corre por carpeta cambiada (filtros de ruta) y, además, siempre corre los tests de contrato cuando cambia `apps/api` o `packages/contracts`.

**Cómo se arma sin romper nada.**

1. Se crea el repo nuevo **con el historial de este** (este repo pasa a `apps/web` con `git filter-repo --to-subdirectory-filter`), para no perder `git blame`.
2. Se ajustan rutas de scripts, hooks de Git (`.githooks/`), Dockerfile y CI. El front se sigue construyendo y desplegando igual.
3. Se agregan `apps/api` vacío, `packages/permissions` y `database/` (este último ya está acá).
4. `n8n_invokeia_deploy` se incorpora como `deploy/` cuando el backend nuevo tenga su contenedor.

| A favor del monorepo | En contra (y cómo se mitiga) |
| --- | --- |
| Un PR cambia ruta, backend, tipos y front juntos | Más tiempo de CI → filtros por ruta y caché de uv/pnpm |
| Un solo catálogo de permisos para front y backend | Dos ecosistemas (Node y Python) → `just` unifica los comandos |
| Tests E2E contra el backend nuevo en la misma rama | El repo crece → `legacy/n8n-sync` como submódulo, no copiado |
| La documentación y el inventario viven al lado del código | — |

## 2. Backend: stack

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Lenguaje | Python 3.13 | Pedido; buen ecosistema de IA |
| API | **FastAPI** + Pydantic v2 | Validación tipada, dependencias (auth, permisos, tenant, transacción) y OpenAPI para generar los tipos del front |
| Servidor | Uvicorn (o Granian) detrás del Nginx actual | — |
| Acceso a datos | **SQLAlchemy 2.0 async** + asyncpg | ORM para el CRUD y `text()` para SQL nativo (reportes, funciones de la base) con la misma sesión y la misma transacción |
| Esquema | **Liquibase sigue siendo la fuente** | No se suma Alembic: dos herramientas de migración sobre la misma base terminan en conflicto. Los modelos de SQLAlchemy se escriben (o se generan con `sqlacodegen` y se curan) a partir del esquema real, y un test compara modelo contra base |
| Jobs y crons | **Procrastinate** (cola sobre Postgres) | Encolar dentro de la misma transacción del negocio (si hay rollback, el job no existe); crons, reintentos y locks sin sumar Redis. Ver [06](06-jobs-e-integraciones.md) |
| Logs | structlog (JSON) | Un renglón por evento con `request_id`, `tenant`, `user`, `flow` y `step` |
| Trazas | OpenTelemetry (spans por paso) → Grafana Tempo o Jaeger | Opcional al principio; el registro de ejecución en la base cubre lo que da n8n hoy |
| Errores | Sentry (o GlitchTip autoalojado) | Agrupa errores con stack y contexto |
| IA | Capa propia `app/ai` sobre **PydanticAI** (OpenAI y Gemini) | Agentes con herramientas tipadas y salidas validadas. Ver [07](07-ia-y-agentes.md) |
| HTTP saliente | httpx con timeouts y reintentos (tenacity) | — |
| Seguridad | argon2-cffi, PyJWT | Ver [03](03-seguridad.md) |
| Tests | pytest, pytest-asyncio, testcontainers (Postgres), respx, hypothesis donde sirva | Ver [08](08-plan-de-fases-y-pruebas.md#4-estrategia-de-pruebas) |
| Calidad | ruff (lint y formato), mypy o pyright en modo estricto | Igual que el `strict` de TypeScript del front |

## 3. Capas y carpetas

```
apps/api/src/invokeia/
├── main.py                    # crea la app FastAPI, monta routers, middlewares y el gateway
├── worker.py                  # entrada del worker de jobs
├── settings.py                # configuración (pydantic-settings); nada lee os.environ fuera de acá
├── core/                      # transversal, sin lógica de negocio
│   ├── context.py             # RequestContext: request_id, tenant, user, permisos, idioma, zona horaria
│   ├── db.py                  # engine, sesión, UnitOfWork, SET LOCAL de actor y tenant
│   ├── errors.py              # jerarquía de errores de dominio → respuesta HTTP compatible
│   ├── execution/             # registro de ejecución: Flow, @step, persistencia autónoma
│   ├── security/              # tokens, contraseñas, dependencias require(...), API keys, firmas
│   ├── permissions.py         # enum Perm generado desde packages/permissions
│   ├── events.py              # EventPublisher → Event Pusher (SSE), despachado después del commit
│   ├── outbox.py              # efectos laterales que solo ocurren si la transacción se confirma
│   ├── hooks/                 # registry + dispatcher en proceso (reemplaza a Hooks Dispatcher)
│   ├── compat/                # forma de respuesta de n8n (ver 05): lastNode, números como texto, fechas
│   └── pagination.py, dates.py, money.py, i18n.py …
├── modules/                   # un paquete por módulo de negocio
│   ├── appointments/
│   │   ├── router.py          # rutas HTTP: solo parsea, exige permiso y llama al servicio
│   │   ├── schemas.py         # modelos Pydantic de entrada y salida (el contrato)
│   │   ├── service.py         # casos de uso: un método por operación, cada paso es un @step
│   │   ├── repository.py      # acceso a datos (ORM o SQL nativo)
│   │   ├── models.py          # modelos SQLAlchemy de sus tablas
│   │   ├── policies.py        # reglas de acceso a nivel de fila (sede, doctor, paciente)
│   │   ├── jobs.py            # tareas y crons del módulo
│   │   └── n8n_map.py         # trazabilidad: endpoint ↔ workflow y nodos originales
│   ├── billing/ clinical/ users/ config/ reports/ alerts/ payroll/ portal/ …
├── integrations/              # clientes de servicios externos, sin lógica de negocio
│   ├── email/ storage/ pdf/ whatsapp/ telegram/ calendar/ exchange_rates/ event_pusher/
├── ai/                        # capa de LLM: proveedores, agentes, herramientas, memoria, consumo
└── gateway/                   # reenvío a n8n de las rutas todavía no migradas (ver 05)
```

**Regla de dependencias** (la valida un test con `import-linter`): `router → service → repository → models`. `core` no importa de `modules`. Un módulo usa a otro **solo por su `service`**, nunca por su repositorio. `integrations` no conoce a `modules`.

## 4. Código reutilizable: clases base

Lo que n8n repite nodo a nodo pasa a clases base y utilidades, una sola vez.

```python
# core/db.py — la sesión y la transacción las maneja la dependencia, no el servicio
class UnitOfWork:
    """Una transacción por request o por job. Setea actor y tenant para los triggers de auditoría
    (SET LOCAL app.current_user_id / app.tenant_id / app.current_ip_address / app.current_session_id),
    confirma al final y, recién después del commit, despacha el outbox (eventos, correos, hooks async)."""

# modules/_base/repository.py
class Repository[M]:
    """CRUD tipado sobre un modelo: get, get_or_404, list (filtros, orden, paginación con la forma
    que ya usa el front), add, update (setea updated_by), soft_delete donde exista, y helpers para
    SQL nativo con parámetros (nunca interpolación). Siempre filtra por tenant."""

# modules/_base/service.py
class Service:
    """Recibe UnitOfWork y RequestContext. Expone casos de uso. No hace commit."""

# core/execution/flow.py
class Flow:
    """Un caso de uso trazado. Cada paso se declara con el nombre del nodo de n8n que reemplaza."""
```

Ejemplo de cómo queda un endpoint. Es **ilustrativo**: los nombres de paso salen siempre de la ficha real del flujo (`inventario/flujos/all-sales-quote-endpoints.md`), nodo por nodo.

```python
# modules/billing/router.py
@router.post("/quotes/upsert", response_model=QuoteUpsertOut)
async def upsert_quote(
    body: QuoteUpsertIn,
    ctx: RequestContext = Depends(require(Perm.SALES_QUOTES_CREATE, Perm.SALES_QUOTES_UPDATE, mode="any")),
    svc: QuoteService = Depends(QuoteService.dep),
):
    return await svc.upsert(body)

# modules/billing/service.py
class QuoteService(Service):
    @flow("All Sales Quote endpoints", entry="POST /quotes/upsert")
    async def upsert(self, data: QuoteUpsertIn) -> QuoteUpsertOut:
        async with step("Validate cash session"):           # subflujo «Is Cash session active workflow»
            await self.cashier.require_open_session(self.ctx.user_id)
        async with step("Upsert quote header"):              # nodo(s) de la ficha
            quote = await self.quotes.upsert_header(data)
        async with step("Replace quote items"):              # nodo(s) de la ficha
            await self.quotes.replace_items(quote.id, data.items)
        async with step("Dispatch hooks quote.after_upsert"):
            await self.hooks.dispatch("quote.after_upsert", quote)
        self.events.publish("quote.updated", quote_id=quote.id)  # sale después del commit
        return QuoteUpsertOut.from_model(quote)
```

Si un paso falla, la excepción corta el flujo, la transacción hace rollback y el registro de ejecución guarda **qué paso falló y por qué** (ver [04](04-transacciones-trazas-y-errores.md)).

### Utilidades comunes (de los nodos Code que se repiten)

El inventario muestra patrones de JS repetidos en muchos nodos Code. Cada uno pasa a una utilidad con tests:

| Utilidad | Reemplaza |
| --- | --- |
| `core/compat/n8n.py` | La forma de respuesta de n8n (`allEntries`, `firstEntryJson`, `{}` vacío) |
| `core/pagination.py` | Los `LIMIT/OFFSET` + `count(*)` y la forma `{ data, total, page, pageSize }` de cada listado |
| `core/dates.py` | Conversión de fechas con la zona del cliente y el formato que espera el front (skill `date-formatting`) |
| `core/money.py` | Montos con moneda, tipo de cambio del día y redondeo (hoy repartido entre caja, facturas y pagos) |
| `core/phone.py`, `core/text.py` | Normalización de teléfonos (WhatsApp), `unaccent`, búsqueda sin acentos |
| `core/sequences.py` | `generate_sequence_value` (numeración de facturas y recibos) |
| `integrations/email/templates.py` | *Build Email* (28 k caracteres de JS) |
| `integrations/pdf/` | *Build PDF* + Gotenberg |
| `core/files.py` | Subidas, binarios, `Content-Type` y `Content-Disposition` (logo, firma, imágenes, PDFs) |

## 5. Contexto de cliente desde el día uno

Aunque al principio cada instancia siga siendo de un solo cliente, **todo el código recibe el tenant en el contexto** (`ctx.tenant_id`), los repositorios filtran por él y los jobs corren por tenant. En modo «instancia única» el tenant sale de la configuración. Así, la fase 2 (multitenant) cambia la configuración y los datos, no el código. Ver [09](09-multitenant.md).

## 6. Despliegue durante la migración

Por cliente se agrega un contenedor `api` (y uno `worker`) a la composición actual, en la misma red interna que Postgres y Gotenberg:

```
Nginx ─► api (FastAPI + gateway) ─┬─► rutas migradas: Python → Postgres
                                   └─► rutas no migradas: proxy → n8n (igual que hoy)
         worker (jobs y crons de las partes migradas)
```

El front cambia **una sola variable**: `NEXT_PUBLIC_API_URL` pasa del dominio de n8n al de la API. Como el front arma las URLs como `<apiUrl>/webhook/<ruta>` (`getWebhookBaseUrl()`), la API sirve todo bajo el prefijo `/webhook` para no tocar `routes.ts`. El resto lo decide la tabla de rutas del gateway. En multitenant hay una sola API para todos (ver [09](09-multitenant.md)).
