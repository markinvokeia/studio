# 05 · Contrato REST, adaptadores del front y convivencia con n8n en DEV

Decisiones D1–D4 ([11](11-decisiones-y-riesgos.md)): **contrato REST nuevo desde el principio**, **las páginas no cambian** (solo `NEXT_PUBLIC_API_URL`), **paridad por resultado de negocio**, **DEV se migra de a poco** y **producción cambia una sola vez**.

## 1. El contrato REST

- Todo bajo `/v1`, con recursos y verbos REST, nombres en inglés y `snake_case` en el JSON (como ya usa la base).
- **Una operación de negocio, un endpoint.** Donde hoy la pantalla encadena llamadas para completar una sola acción, el endpoint nuevo hace todo en **una transacción**. Ejemplos:

  | Hoy (n8n) | REST nuevo |
  | --- | --- |
  | `POST /appointments/upsert` → `POST /appointments/link_invoice` (y enlazar presupuesto) | `POST /v1/appointments` con `quote_id` / `invoice_id` opcionales; la cita y los enlaces se guardan juntos o no se guarda nada |
  | Crear factura → registrar pago → asignar pago a la factura | `POST /v1/invoices` con `payments[]` opcional |
  | Listado + `count` en dos llamadas | Un `GET` paginado con `{ items, total, page, page_size }` |

  Cada fusión se anota en la ficha del módulo, con el flujo viejo que reemplaza.
- **Paginación** por offset (`page`, `page_size`) donde las pantallas ya pagina así; cursor solo donde haga falta (historiales grandes).
- **Errores** RFC 9457 (`application/problem+json`: `type`, `title`, `status`, `detail`, `instance`, más `code` y `request_id`). Validación = 422 con la lista de campos.
- **Fechas** según el [modelo de fechas](12-modelo-de-fechas.md).
- **OpenAPI** generado por FastAPI → **cliente TypeScript generado** (`openapi-typescript` + `openapi-fetch`) en `src/services/v1/`. El build del front falla si una respuesta cambia de forma.
- **Schemathesis** prueba el contrato contra el OpenAPI en la CI.

## 2. Las páginas no se tocan: adaptadores

Hoy las páginas y los servicios del front llaman `api.get/post(API_ROUTES.X, …)` contra las rutas de n8n. Para no tocarlas:

```
página ──► api.post(API_ROUTES.APPOINTMENTS_UPSERT, body)      (sin cambios)
             │
             ▼  src/services/api.ts → resolveLegacyAdapter(método, ruta)
        ¿la ruta tiene adaptador y GET /v1/meta anuncia su operación?
             ├─ no ─► fetch(`${apiUrl}/webhook/...`)            (gateway → n8n de DEV, o n8n directo)
             └─ sí ─► adapter.handle({ data, params, query })   (llama a /v1 con el cliente generado)
                       └─ devuelve la forma que la página ya usa
```

Implementado en `f0-feat0.8`:

| Pieza | Dónde | Qué hace |
| --- | --- | --- |
| Registro | `src/services/legacy-adapters/index.ts` | `ADAPTERS`: cada adaptador declara `operation` (operationId de `/v1`, p. ej. `users.list`), `method`, `route` (la plantilla de `API_ROUTES` que pasa la página, o un patrón) y `replaces` (workflow y nodos de n8n). Las rutas sin adaptador no pagan nada: ni siquiera consultan `/v1/meta` |
| Encendido | `src/services/legacy-adapters/capabilities.ts` | Consulta `GET /v1/meta` una vez (5 min de caché; 1 min si falla). **Contra n8n esa ruta no existe: ningún adaptador se enciende y todo va a `/webhook`**, así que en el front lo único que cambia es `NEXT_PUBLIC_API_URL` |
| Vuelta atrás | Backend: `V1_DISABLED_OPERATIONS=users.list,…` · Front: `NEXT_PUBLIC_V1_ADAPTERS=off` o `-users.list` | La operación apagada deja de figurar en `/v1/meta` y la página vuelve a n8n sin desplegar el front (en ≤ 5 min) |
| Cliente generado | `src/services/v1/schema.d.ts` (de `apps/api/openapi.json`) + `src/services/v1/client.ts` | `pnpm api:client` vuelca el OpenAPI de FastAPI y genera los tipos (`openapi-typescript`); `v1Client()` es `openapi-fetch` con el token del usuario. `callV1()` aplica `timeoutMs`/`signal` como `api.ts`. `pnpm api:client --check` falla si el contrato cambió sin regenerar |
| Errores | `src/services/http-errors.ts` | `api.ts` y `callV1()` arman el mismo `ApiRequestError`: `message` (de `message`/`detail`/`error`/`title`), `status`, `data`, y si es RFC 9457 además `problem`, `code` y `requestId` |
| Tests | `pnpm test:unit` (vitest) | Ruta migrada → `/v1` y forma vieja; contra n8n → `/webhook`; apagado en backend y en front; error RFC 9457 → `ApiRequestError`; token; timeout |

- Si una ruta vieja quedó **fusionada** en otra operación (por ejemplo, `link_invoice` ahora va dentro de `POST /v1/appointments`), su adaptador resuelve el caso: o la página ya manda todo junto, o el adaptador hace la llamada que corresponde. Solo cuando no hay forma limpia se toca la página, lo mínimo.
- Lo nuevo que se escriba en el front usa el cliente generado directo, sin adaptador.
- Cada adaptador tiene tests unitarios (entrada vieja → llamada REST → salida vieja) y fecha de baja: cuando la página se toca por otro motivo, pasa al cliente generado y el adaptador se borra.

## 3. Convivencia con n8n en DEV

En DEV conviven las dos cosas mientras dura la migración. **En producción no hay convivencia** (D4).

- **El gateway** sigue siendo la entrada única en DEV: `/v1/*` lo atiende Python y `/webhook/*` se reenvía a n8n de DEV. La respuesta trae `X-Served-By`.
- **Llamadas internas de n8n a n8n** (25 nodos HTTP con `$env.N8N_URL`): siguen yendo a n8n mientras su destino no esté migrado. Cuando se migra el destino, se apuntan al gateway.
- **Subflujos compartidos** que ya se migraron (*Send Email*, *Events*, *Attachements CRUD*…): si algún workflow de n8n de DEV todavía los usa, el subflujo queda como adaptador que llama a `/v1` con un token de servicio, para que la lógica viva en un solo lugar.
- **Crons:** cada uno corre en un solo lado. `job_ownership` decide si lo corre n8n de DEV o el worker; al pasarlo al worker se desactiva en n8n de DEV.
- **Columnas de fecha:** no se convierten hasta el corte; el backend las lee y escribe según cómo las guarda hoy n8n ([12](12-modelo-de-fechas.md#3-convivencia-en-dev-mientras-se-migra)).

## 4. Paridad por resultado de negocio

Para cada operación migrada se ejecuta el **mismo caso de negocio** por los dos caminos y se compara el efecto: n8n de DEV sobre la base DEV, y `/v1` + adaptador sobre `dev-migration`. Las dos bases tienen **los mismos datos** (la suite recrea el clon desde DEV antes de probar, D18) aunque la estructura del clon ya haya avanzado: la lógica tiene que responder igual.

| Se compara | Cómo |
| --- | --- |
| **Datos guardados** | Filas creadas o cambiadas en las tablas que toca la operación (sin ids ni marcas de tiempo generadas) |
| **Importes y estados** | Totales, saldos, estado de la cita, de la factura, de la caja |
| **Mensajes y efectos** | Lo que se encola para salir (correo, WhatsApp, evento SSE), en modo sandbox sin enviar a nadie |
| **Lo que ve la página** | La respuesta del adaptador comparada con la de n8n para la misma entrada |
| **Errores** | Los mismos casos inválidos se rechazan (código y motivo equivalentes) |

- Los casos de **lectura** se comparan directamente (misma entrada → misma información).
- Los de **escritura** crean el mismo dato de prueba en las dos bases, comparan el efecto y **limpian lo que crearon en las dos** (DEV es compartida).
- Las **diferencias a propósito** (correcciones de seguridad, transacciones que ahora rechazan lo que antes quedaba a medias, llamadas fusionadas) se declaran en el caso con su motivo.
- Se corre con la suite (`pnpm test:migration`) y se carga en la planilla Tests-Backend.

## 5. Rarezas de n8n que los adaptadores tienen que reproducir

Para que las páginas reciban lo de siempre, el adaptador reproduce lo que n8n entregaba. Se verifica con la respuesta grabada de n8n para cada ruta.

| Comportamiento de n8n | Dónde |
| --- | --- |
| Respuesta = último nodo, **todos los ítems** (siempre array) | 93 webhooks |
| Respuesta = último nodo, **primer ítem** (objeto) | 75 webhooks |
| Sin resultados → `[]`, `{}`, `[{}]` (por `alwaysOutputData`) o cuerpo vacío, según la ruta | Listados |
| `bigint` y `numeric` como texto (`"1500.00"`) | Montos, totales |
| Fechas: `timestamptz` en ISO UTC con milisegundos; `timestamp` sin zona según la zona del proceso | Todo lo que tiene fechas |
| Códigos HTTP tomados de un campo (`$json.statusCode`, `$json.code`…) | 56 nodos |
| Nombres de campo tal cual los arma cada SQL o nodo Set | Todos |

Lo que **no** se reproduce porque es un error: comodines en el email del login (`ILIKE`), escrituras a medias, endpoints sin autenticación que no deberían serlo y SQL interpolado.

## 6. Diferencias entre instancias

Cada cliente tiene su copia de los workflows y su esquema. Antes de cada módulo se compara el inventario y el esquema de cada instancia contra DEV. Lo distinto se resuelve como configuración, flag o hook del tenant; los clientes grandes con servidor propio pueden llevarlo en su rama (D12).
