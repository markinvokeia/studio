# 11 · Decisiones y riesgos

Este documento manda sobre los demás: si algo de 02–10 lo contradice, vale lo que está acá.

## 1. Decisiones tomadas (14/12/2026)

Tomadas a partir de este plan y del documento de Raidel Martínez «Migración InvokeIA: análisis, plan y preguntas» (13/12/2026).

| # | Tema | Decisión | Consecuencias |
| --- | --- | --- | --- |
| D1 | **Contrato** | **REST nuevo desde el principio** (`/v1`), con OpenAPI y **cliente TypeScript generado**. Se aprovecha para **unir llamadas que hoy se encadenan** y mejorar la lógica y el rendimiento donde se pueda (por ejemplo, crear una cita y en la misma operación enlazarle el presupuesto o la factura) | Se deja de reproducir las rarezas de n8n. La paridad compara **resultados de negocio** (ver D3). Ver [05](05-compatibilidad-con-n8n.md) |
| D2 | **Front** | **Solo cambia `NEXT_PUBLIC_API_URL`.** No se rediseñan pantallas y se evita tocar el código de las páginas | El cambio de contrato queda en la capa de servicios del front: cliente generado en `src/services/v1/` y **adaptadores** en `api.ts` que traducen cada ruta vieja ya migrada a su llamada REST y devuelven la forma que la página ya usa. Si una página necesita cambiar (por ejemplo, porque dos llamadas pasan a ser una), se cambia lo mínimo |
| D3 | **Paridad** | Se compara el **resultado de negocio** contra n8n de DEV: datos guardados, importes, estados, mensajes enviados y lo que la página termina mostrando | El comparador pasa de «misma respuesta byte a byte» a «mismo efecto»: estado de la base antes/después y respuesta adaptada igual a la de n8n |
| D4 | **DEV y producción** | **En DEV se migra de a poco**, módulo a módulo, con el gateway reenviando a n8n de DEV lo que falta. **Producción cambia una sola vez**, cuando todo está hecho y probado | Nada de convivencia n8n + Python en producción. El gateway es una herramienta de DEV |
| D5 | **Migraciones de esquema** | **Alembic.** Se deja Liquibase y el SQL numerado de `database/scripts` | Revisión baseline = esquema actual de DEV. Lo anterior queda como historia en `database/` (no se agrega nada ahí); DEV quedó marcada en la revisión `0001` |
| D6 | **Redis** | Sí (o Valkey): caché, límite de pedidos, idempotencia, colas y pub/sub | Si se cae, la caché y los límites siguen funcionando abiertos (*fail open*) |
| D7 | **Jobs y crons** | **Taskiq** sobre Redis, con **outbox en Postgres** | Los efectos externos se guardan en la misma transacción y el worker los despacha con reintentos. Reemplaza a Procrastinate en el plan |
| D8 | **Modelo de fechas** | El del documento de Raidel: instantes en `timestamptz` UTC, zona IANA de la clínica o sede, `date` para fechas civiles, `time` + zona para horarios | Ver [12](12-modelo-de-fechas.md). Las columnas se convierten en el corte (D11) |
| D9 | **IA** | **Perfiles por tarea** (`whatsapp_agent`, `clinical_text`, `transcription`…): el perfil decide proveedor, modelo y parámetros, con cambio por cliente y proveedor de respaldo. Prompts versionados como archivos, evals antes de cambiar de modelo o de prompt, y registro de tokens y costo | Se suma al ahorro de tokens de [07](07-ia-y-agentes.md) (reglas e índice local antes del modelo) |
| D10 | **Errores** | **RFC 9457** (`application/problem+json`), como propone Raidel. Validación = **422** | `api.ts` del front lee `detail`/`title` además de `message` (un solo cambio central) |
| D11 | **Multitenant: prioridad** | **Una base y una API para todos los clientes**, con `tenant_id` en cada tabla y aislamiento por RLS. **El corte a producción de cada cliente es su paso a la base multitenant** (con la conversión de ids y de fechas) | Un solo corte por cliente en vez de dos. El silo viejo queda apagado e intacto como vuelta atrás. Ver [09](09-multitenant.md) |
| D12 | **Clientes con código propio** | Lo que varía se resuelve con **configuración, flags y hooks por tenant**. Los **clientes grandes con servidor propio** pueden tener una **rama** con su versión del código | Las ramas de cliente se rebasan sobre `main` en cada versión; lo que se repite en dos ramas pasa a ser flag o hook en `main` |
| D13 | **Detalles técnicos** | Ruff `S608` (SQL armado como texto) y `DTZ` (fechas sin zona) en la CI; **Schemathesis** contra el OpenAPI; `/health/live` y `/health/ready`; **CORS con lista blanca por tenant**; **congelar features nuevas en n8n** (salvo urgencias: lo nuevo se hace en el backend) | — |
| D14 | **Next 16 y React 19** | En la **Fase 0**, antes de tocar el front por la migración | Commit propio, con la suite E2E completa antes y después |
| D15 | **Stack ya decidido** | Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2 async (asyncpg), uv, Ruff, mypy estricto, PydanticAI, structlog, OpenTelemetry, Sentry | — |
| D16 | **Seguridad** | Las correcciones urgentes (U1–U8 de [03](03-seguridad.md)) van **ya, en n8n**; todo problema de seguridad que se encuentre al migrar se corrige en ese momento, también en el front | — |
| D17 | **Responsables por módulo** | Por ahora no | — |
| D18 | **Base de la migración: mismos datos, distinta estructura** | El backend nuevo trabaja sobre **`dev-migration`**, un clon de DEV en el mismo servidor (`pnpm api:db:clone`). DEV (`n8n_project`) solo se lee y no tiene ningún objeto de la migración. La estructura del clon avanza con las revisiones de Alembic, pero **la lógica y los flujos tienen que responder igual que en DEV, con el mismo juego de datos** | Cada revisión se aplica sobre una copia fresca de DEV conservando los datos. La suite empieza recreando el clon (`sync`); la paridad que escribe corre el mismo caso en las dos bases y limpia en las dos |
| D19 | **Esquema de los clientes** | Por ahora se asume que **todos los clientes tienen el mismo esquema** que DEV (la revisión `0001`); no se hace el diff de esquema por cliente | Si al cargar un cliente en la base multitenant aparece una diferencia, se resuelve en ese momento con una revisión propia |

### Se mantienen del plan anterior

- Traza paso a paso con el nombre de cada nodo de n8n ([04](04-transacciones-trazas-y-errores.md)).
- Permisos en el token como bitset + versión `pv` ([03](03-seguridad.md)).
- Monorepo con el front ([02](02-arquitectura-objetivo.md)).
- Inventario, fichas por workflow y suite de pruebas (`pnpm migration:inventory`, `pnpm test:migration`).

### Errores del documento de Raidel que se corrigieron

En su lista de workflows a descartar hay tres **activos y centrales**:

- **All Appointment Workflows** es la agenda: 311 nodos y 38 endpoints. Solo «All Appointment Workflows2» está vacío y archivado.
- **Main 2** es el agente interno (`/api/chat/message`). «Main» sí está inactivo.
- **Agent_Availability2** lo usan citas, WhatsApp y el agente de calendario. «Agent_Availability» sí está inactivo.

Sus cifras (675 webhooks, 126 sin autenticación, 846 nodos Code) cuentan también lo archivado e inactivo; las de este plan (564, 70, 675) solo lo activo. Las dos son correctas.

## 2. Preguntas abiertas

1. ¿La copia de `sync_workflows_invokeia` es de DEV, de `test` o de un cliente? ¿Cuánto difieren las instancias entre sí?
2. ¿Qué PDFs genera todavía el backend, si el front ya imprime localmente presupuestos, facturas y pagos?
3. ¿Siguen en uso los canales del agente interno por Telegram, Gmail y Evolution?
4. ¿Nóminas y órdenes de estudio (con workflows pero sin rutas en esta rama del front) entran en el alcance?
5. ¿Requisitos legales de retención para historia clínica y auditoría en cada país?
6. ¿Dónde se aloja la instalación multitenant?
7. ¿Qué clientes son «grandes con servidor propio» (D12) y cuáles van a la base multitenant?
8. Proveedor de cobro y facturación electrónica para la fase 4.
9. Días de prueba por defecto y límites durante la prueba.
10. ¿Algún consumidor externo llama a los webhooks además del front (Laborarte, web pública, Make, Zapier)?

## 3. Riesgos

| # | Riesgo | Prob. | Impacto | Mitigación |
| --- | --- | --- | --- | --- |
| R1 | Lógica escondida en nodos Code que no se reproduce | Alta | Alto | Ficha por workflow con todos sus nodos; paridad de resultados de negocio contra n8n de DEV; E2E de cada página |
| R2 | El corte único por cliente (backend + multitenant + fechas) sale mal | Media | Muy alto | Ensayo completo con copia anonimizada de cada cliente; sumas de control; silo intacto 30 días; un cliente piloto primero |
| R3 | Los adaptadores del front se vuelven una capa permanente | Media | Medio | Cada adaptador es por ruta y tiene fecha de baja: la página pasa al cliente generado cuando se toque por otro motivo |
| R4 | Conversión de fechas mal clasificada (citas corridas 3 horas) | Media | Alto | Clasificación columna por columna ([12](12-modelo-de-fechas.md)); muestras antes/después en el ensayo; revisión inversa |
| R5 | n8n de DEV sigue cambiando mientras se migra | Media | Medio | Congelamiento (D13); `pnpm migration:inventory` avisa qué fichas cambiaron |
| R6 | Diferencias de esquema entre clientes al hacer la baseline de Alembic | Media | Alto | Diff de esquema de cada cliente contra DEV en la Fase 0 |
| R7 | Fuga de datos entre clientes en multitenant | Baja | Muy alto | RLS + filtro en la app + tests de aislamiento desde el primer módulo |
| R8 | Ramas de clientes grandes que divergen | Media | Medio | Rebase en cada versión; lo repetido pasa a flag o hook |
| R9 | Redis como pieza nueva | Baja | Medio | *Fail open* en caché y límites; persistencia AOF; monitoreo |
| R10 | Agentes de IA difíciles de igualar | Media | Medio | Evals con conversaciones reales anonimizadas antes del corte |
| R11 | Traducción JS → Python cambia montos u orden | Media | Alto | `Decimal` para dinero, collation explícita, tests específicos en facturación, caja y agenda |
| R12 | Uso real desconocido (se migra algo muerto o se borra algo vivo) | Media | Medio | Ejecuciones de los últimos 90 días de cada n8n de producción antes de cada módulo |
