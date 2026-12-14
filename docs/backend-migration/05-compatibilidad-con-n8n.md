# 05 · Compatibilidad con n8n y migración por rutas

Regla: **el front no se entera.** Mientras dura la migración, cada endpoint del backend nuevo responde exactamente lo mismo que el webhook de n8n que reemplaza (ruta, método, códigos, forma del JSON, tipos de los valores). Las mejoras de contrato se hacen después, a propósito y con el front en el mismo PR.

## 1. El gateway de migración

```
Front ──► https://api.<cliente>/webhook/<ruta>
             │
             ▼
        Gateway (dentro de la API)
        busca (método, ruta, tenant) en gateway_routes
             │
   ┌─────────┼──────────────┬───────────────────┐
   ▼         ▼              ▼                   ▼
  n8n       api           shadow              canary
 (proxy)  (Python)   n8n responde;        Python para una lista
                     Python corre aparte   de usuarios o un %;
                     y se comparan         el resto, n8n
                     (solo lecturas)
```

```sql
CREATE TABLE gateway_routes (
  method       text,
  path         text,             -- '/appointments/upsert', con :param si corresponde
  tenant_id    ... NULL,         -- NULL = todas las instancias
  target       text,             -- n8n | api | shadow | canary
  canary_users uuid[], canary_pct int,
  changed_by   uuid, changed_at timestamptz, note text,
  PRIMARY KEY (method, path, tenant_id)
);
```

- **Por defecto todo va a n8n.** El primer despliegue del backend es solo el gateway: el comportamiento no cambia, pero ya queda registrada cada llamada (`exec_runs` con `kind = proxy`, duración y código). Eso da la **línea de base** de latencia y errores de cada endpoint antes de tocarlo.
- **Pasar una ruta a Python** es cambiar una fila. **Volver atrás** también, sin desplegar. Se puede hacer por cliente (primero `test`, después uno chico, después el resto).
- El proxy reenvía método, ruta, query, cuerpo (JSON, `multipart` y binario) y la cabecera `Authorization` tal cual, y devuelve estado, cabeceras y cuerpo de n8n sin tocarlos (en streaming, para PDFs e imágenes).
- **Shadow** solo para lecturas: el usuario recibe la respuesta de n8n; en segundo plano se llama al servicio Python con los mismos datos y se guarda la diferencia normalizada (`gateway_shadow_diffs`). Una ruta pasa a `api` cuando lleva días sin diferencias con tráfico real.
- **Escrituras:** no hay shadow (se escribiría dos veces). Se validan con los tests dorados (abajo) contra una base de DEV y después con canary.

### Llamadas que no pasan por el front

| Caso | Riesgo | Qué se hace |
| --- | --- | --- |
| n8n llama a sus propios webhooks por HTTP (25 nodos con `$env.N8N_URL` o el host fijo) | Siguen yendo a la versión vieja aunque la ruta ya esté migrada | Antes de la ola 1, esos nodos pasan a llamar a la URL del gateway (`INVOKE_IA_API_BASE`). Así también siguen la tabla de rutas |
| Un workflow todavía en n8n usa un **subflujo** que ya se migró (*Send Email*, *Events*, *Attachements CRUD*…) | La lógica queda duplicada y puede divergir | El subflujo de n8n se vacía y queda como **adaptador**: un nodo HTTP que llama al endpoint interno del backend con un token de servicio. La lógica vive en un solo lugar |
| **Crons** | Si el cron corre en n8n y en Python, se manda dos veces el recordatorio | `job_ownership (job, tenant, owner)`: el scheduler de Python solo corre los jobs que son suyos, y al pasarle uno se desactiva el cron en n8n (por la API de n8n) en el mismo paso |
| Integraciones externas que llaman directo al dominio de n8n (YCloud, WhatsApp Cloud, Laborarte, ElevenLabs) | No pasan por el gateway | Se cambia la URL en cada proveedor al migrar esa integración (ola 10), con período de convivencia: los dos dominios responden |

## 2. Rarezas de n8n que el front da por sentadas

Cada una se reproduce en `core/compat/` y se verifica con las respuestas doradas. **Ninguna se asume: se confirma grabando la respuesta real de n8n.**

| # | Comportamiento de n8n | Dónde | Cómo se reproduce |
| --- | --- | --- | --- |
| C1 | **Respuesta = último nodo, todos los ítems** (`lastNode` + `allEntries`): siempre un array, aunque haya uno solo | 93 webhooks | `response_mode = "all"` → lista |
| C2 | **Respuesta = último nodo, primer ítem** (`lastNode` + `firstEntryJson`): un objeto; si hay varios, solo el primero | 75 webhooks | `response_mode = "first"` → objeto |
| C3 | **Sin ítems** en el último nodo: n8n responde vacío o `{}` según la versión y el modo | Listados sin resultados | Grabado por endpoint: `[]`, `{}` o cuerpo vacío |
| C4 | **`alwaysOutputData`** (411 nodos): un SELECT vacío produce un ítem `{}` y el flujo sigue | Muchos | Si el ítem vacío llega a la respuesta, se reproduce (por ejemplo `[{}]` en vez de `[]`) |
| C5 | **`respondToWebhook` con `allIncomingItems` / `firstIncomingItem` / JSON armado** | 390 JSON, 104 todos, 35 primero | El esquema de salida de cada endpoint se copia de la expresión del nodo |
| C6 | **Números grandes como texto.** El nodo Postgres devuelve por defecto `bigint` y `numeric` como string (`"1500.00"`); `integer` y `real`, como número | Montos, totales, ids `bigint` | Serializador por campo: `Decimal` → string con la misma escala; `int8` → string donde n8n lo hacía |
| C7 | **Fechas.** `timestamptz` sale en ISO UTC con milisegundos (`2026-12-14T13:00:00.000Z`); `timestamp` sin zona y `date` dependen de la zona del proceso de n8n | Todo lo que tiene fechas | Serializador de fechas que reproduce el formato grabado. Ojo con `date`: puede correrse un día |
| C8 | **`json`/`jsonb` llegan como objeto**, pero muchos workflows hacen `JSON.stringify` o reciben texto por `convertFieldsToString` | Subflujos, campos `config`, `payload` | Se respeta el tipo que ve el front (objeto o texto) |
| C9 | **Códigos HTTP dinámicos** (`={{ $json.statusCode }}`, `$json.code`, `$json.http_status`) | 56 nodos | Se mapea cada rama a su código |
| C10 | **Errores no controlados**: si el flujo falla, n8n responde 500 con `{"message":"Error in workflow"}` | Cualquiera | Se mejora (la respuesta lleva `message`, `code` y `request_id`); el front ya trata cualquier 500 igual |
| C11 | **Webhooks que responden al recibir** (`onReceived`): devuelven `{"message":"Workflow was started"}` y siguen en segundo plano | 2 | Se encola un job y se responde lo mismo |
| C12 | **Query y path siempre son texto**; `jwtPayload` está disponible en el flujo; el cuerpo de un `GET` se ignora | Todos | Pydantic convierte tipos; se aceptan también los valores como texto (`"1"`, `"true"`) para no romper llamadas actuales |
| C13 | **Binarios**: logo, firma, imagen de servicio y PDFs con `Content-Type` y `Content-Disposition` propios | 15 nodos | Se copian las cabeceras grabadas |
| C14 | **Mayúsculas y nombres de campo** exactamente como los arma el SQL o el nodo Set (`camelCase` y `snake_case` mezclados) | Todos | Los esquemas de salida usan alias con el nombre exacto |
| C15 | **Orden de los listados** sin `ORDER BY` explícito | Algunos SELECT | Se agrega el orden que hoy sale en la práctica (el de la PK, normalmente) y se deja explícito |

### Rarezas que NO se reproducen (son errores)

| Rareza | Qué se hace |
| --- | --- |
| Login con `email ILIKE $1`: `%` o `_` en el email funcionan como comodines | Comparación exacta sin distinguir mayúsculas (`lower(email) = lower($1)`) |
| Escrituras a medias por *continue on fail* | Transacción (ver [04](04-transacciones-trazas-y-errores.md)) |
| Endpoints sin autenticación que no deberían serlo | Se protegen (ver [03](03-seguridad.md)) |
| SQL interpolado | Parámetros |

## 3. Respuestas doradas (golden tests)

Antes de migrar un endpoint se graba qué responde n8n, para compararlo después con Python:

1. **Datos fijos:** una base de DEV restaurada desde un snapshot conocido (`scripts/db/`), igual para n8n y para Python.
2. **Casos:** por endpoint, los casos de la ficha (feliz, vacío, no encontrado, cada rama de error, cada `IF` importante). Se arman a mano en el primer endpoint de cada tipo y se completan con lo que capture el gateway en DEV (las llamadas reales que hace el front y los E2E).
3. **Grabación:** `tools/migration/record` llama a n8n y guarda pedido y respuesta (estado, cabeceras relevantes y cuerpo) en `apps/api/tests/golden/<módulo>/<endpoint>/<caso>.json`.
4. **Comparación:** el test llama al endpoint de Python con el mismo pedido sobre la misma base y compara con normalización (ids y fechas generados, orden cuando no importa). En las escrituras se compara también **el estado de la base después** (filas tocadas por la operación).
5. Cuando la ola pasa a `api` en todos los clientes, las doradas quedan como tests de regresión del contrato.

## 4. Diferencias entre instancias

Cada cliente tiene su copia de los workflows y su esquema. Antes de cada ola:

- `pnpm n8n:dev`-like contra cada instancia (solo lectura) para bajar sus workflows y correr `pnpm migration:inventory --src <carpeta>`; un diff entre inventarios muestra los endpoints que cambian por cliente.
- Un diff de esquema (Liquibase `diff` o `pg_dump --schema-only` normalizado) por instancia contra DEV.
- Lo que sea distinto por cliente (por ejemplo *Laborarte - Brackets Up*) se resuelve como **configuración o hook del tenant**, no como un `if cliente == …` en el código.
