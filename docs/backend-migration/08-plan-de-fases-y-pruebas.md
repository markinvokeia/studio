# 08 · Plan de fases y pruebas

Según las decisiones del 14/12/2026 ([11](11-decisiones-y-riesgos.md)): **en DEV se migra de a poco**, módulo a módulo y página a página; **producción cambia una sola vez** por cliente, cuando todo está hecho y probado, y ese corte es también su paso a la base **multitenant**.

## 1. Vista general

```
Fase 0  Base técnica ──────────► Next 16, Alembic, Redis, Taskiq, outbox, fechas, puertos, CI, suite
Fase 1  Módulos en DEV ────────► ola 1 … ola 11; página por página; paridad de negocio contra n8n de DEV
Fase 2  Preparación del corte ─► multitenant (tenant_id, RLS, ids), conversión de fechas, ensayos por cliente
Fase 3  Corte por cliente ─────► test → piloto → resto; silo viejo apagado e intacto 30 días
Fase 4  Autoregistro y prueba ─► alta sola de clínicas nuevas (doc 10)
Fase 5  Cobro ─────────────────► suscripciones y medios de pago
```

**Commits:** cada feature lleva el prefijo `fX-featX.Y` (X = fase, Y = feature) y la suite se corre con la misma etiqueta. Las etapas 01–04 de la Fase 0 se hicieron antes de esta convención.

En paralelo y desde ya: las correcciones de seguridad urgentes (U1–U8 de [03](03-seguridad.md)) **en n8n**, y el congelamiento de features nuevas en n8n (lo nuevo se hace en el backend).

## 2. Fase 0 · Base técnica

| Entregable | Detalle | Estado |
| --- | --- | --- |
| Entorno local | Front y backend en localhost, base y n8n de DEV; gateway; `X-Served-By` | Hecho (etapas 02–03) |
| Suite y paridad | `pnpm test:migration`, reporte por etapa, planilla Tests-Backend | Hecho (etapa 03); la paridad pasa a resultados de negocio |
| Documentación de la API | Swagger en `/_docs`, ReDoc, OpenAPI | Hecho (etapa 03) |
| Correcciones U1–U8 | En n8n, verificadas en cada instancia | Pendiente |
| **Next 16 + React 19** | Commit propio, con la suite E2E antes y después (D14): Next 16.5, React 19.3, next-intl 4, `middleware.ts` → `proxy.ts` | Hecho (`f0-feat0.9`) |
| **Alembic** | Baseline = esquema de DEV (solo lectura para generarla); `alembic stamp` en DEV; `database/` queda como historia | Hecho (etapa 04 = `f0-feat0.4`) |
| **Base `dev-migration`** | Clon de DEV para el backend nuevo (D18); `pnpm api:db:clone`; DEV sin objetos de la migración; la suite reclona antes de probar (mismos datos) | Hecho (`f0-feat0.7`) |
| ~~Diff de esquema por cliente~~ | Descartado por ahora (D19): para el multitenant se asume que todos los clientes tienen el esquema de la `0001` | No se hace |
| **Redis + Taskiq + outbox** | Redis local, worker y scheduler de Taskiq, tabla `outbox` (revisión `0002`, aplicada en DEV), despacho con préstamo, reintentos y barrido | Hecho (`f0-feat0.5`) |
| Núcleo | `RequestContext` con tenant, `UnitOfWork` con `SET LOCAL`, RFC 9457, registro de ejecución (`exec_runs`/`exec_steps`, revisión `0003`), `/health/live` y `/health/ready`, límite de tamaño, Ruff `S608`/`DTZ` | Hecho (`f0-feat0.6`); el usuario del contexto llega con la ola 1 (auth) |
| **Modelo de fechas** | `core/dates`, regla `DTZ`, zona en clínica/sede (revisión `0005`, en `dev-migration`), clasificación de columnas ([12](12-modelo-de-fechas.md)) | Hecho (`f0-feat0.7`); la zona del tenant llega con la fase 2 |
| **Seguridad base** | Verifica el JWT de n8n con el mismo secreto (solo HS256, vencimiento real), permisos efectivos desde la base con caché de 30 s (solo usuario y roles activos, token del logout revocado), `require(...)`/`CurrentUser`/`@public` con la app que no arranca si un endpoint no declaró nada, OpenAPI con permiso y 401/403 por ruta, catálogo `packages/permissions` (579 códigos, índice estable) con bitset y `pnpm api:perms --check` en la CI | Hecho (`f0-feat0.10`); el token con bitset y `pv` lo emite el login de la ola 1 |
| Puertos de integración | Interfaces en `core/ports` (correo, mensajería, archivos, PDF, calendario, LLM, transcripción, eventos), fakes en `integrations/fake`, registro por configuración (por tenant en la fase 2), base HTTP con reintentos y pasos registrados; primer adaptador real: Event Pusher vía outbox. El resto, cuando lo pida un módulo | Hecho (`f0-feat0.11`) |
| Contrato y front | Cliente generado en `src/services/v1/` (`pnpm api:client`), adaptadores en `api.ts` encendidos por `GET /v1/meta`, vuelta atrás por operación, `api.ts` entiende RFC 9457, vitest (`pnpm test:unit`) | Hecho (`f0-feat0.8`) |
| CI | `.github/workflows/ci.yml`: backend (Ruff con `S608`/`DTZ`, formato, mypy estricto, pytest con contrato Schemathesis e integración con testcontainers), front (`next typegen`, typecheck, lint, vitest, mapa del asistente, i18n) y cliente `/v1` al día. Sin secretos ni acceso a DEV. Lint del front de 61 errores a 0; las reglas del React Compiler (no se usa) quedan como advertencia | Hecho (`f0-feat0.12`) |

## 3. Fase 1 · Módulos en DEV

| Ola | Módulos | Webhooks activos hoy |
| --- | --- | --- |
| 1 | Autenticación, sesión, contraseñas, licencias | 14 |
| 2 | Configuración y catálogos; asistente de ayuda y voz | 102 |
| 3 | Usuarios, pacientes, roles y permisos | 51 |
| 4 | Reportes y panel gerencial | 26 |
| 5 | Agenda y citas (+ recordatorios, Google Calendar, secuencias de tratamiento) | 54 |
| 6 | Historia clínica y módulos clínicos | 92 |
| 7 | Ventas, facturación, pagos, caja; correo, PDF y eventos | 81 + subflujos |
| 8 | Alertas y notificaciones; mantenimiento | 35 + crons |
| 9 | Nóminas; portal del paciente y públicos | 71 |
| 10 | Integraciones externas (`_external`, WhatsApp); importaciones | 34 |
| 11 | Agentes conversacionales | 4 + canales |

El número de endpoints REST será menor que el de webhooks: varios se fusionan en una sola operación (D1).

### Procedimiento por página

Para cada página de la ola (por ejemplo `/sales/quotes`):

1. **Listar lo que usa:** las rutas que llama la página y sus componentes (`inventario/permisos-por-endpoint.md`, columna «Archivos», y un `grep` de `API_ROUTES` en su carpeta).
2. **Leer las fichas** de los flujos (`inventario/flujos/…`): pasos, ramas, escrituras, *continue on fail*, subflujos y qué devuelve cada uno.
3. **Diseñar el REST:** qué operaciones de negocio hay detrás y cuáles llamadas encadenadas se unen en una. Queda escrito en la ficha del módulo.
4. **Decidir el permiso** de cada endpoint ([03](03-seguridad.md#cómo-se-elige-el-permiso-de-cada-endpoint)).
5. **Clasificar las columnas de fecha** de las tablas que toca ([12](12-modelo-de-fechas.md)).
6. **Implementar:** router `/v1`, esquemas, servicio con un `step()` por nodo de n8n reemplazado, transacción, outbox, RFC 9457, revisión de Alembic si cambia el esquema.
7. **Adaptadores del front** para cada ruta vieja que use la página ([05](05-compatibilidad-con-n8n.md#2-las-páginas-no-se-tocan-adaptadores)).
8. **Probar:** unitarios, integración, permisos, paridad de negocio contra n8n de DEV y los E2E de la página en modo local (sección 4).
9. **Registrar:** commit con su reporte de la suite, filas en la planilla Tests-Backend y `seguimiento.csv` marcado.
10. **Apagar en DEV:** el webhook queda sin llamadas desde el front; se desactiva en n8n de DEV cuando ninguna otra cosa lo usa.

### Definición de terminado (por operación REST)

- [ ] El efecto de negocio es igual al de n8n (paridad) o la diferencia está declarada con su motivo.
- [ ] Declara su permiso (o `@public` con motivo) y lo cumple (401/403/2xx probados); reglas por fila donde correspondan.
- [ ] Una transacción; lo externo por outbox.
- [ ] Cada *continue on fail* del flujo original tiene una decisión escrita.
- [ ] `step()` por nodo de la ficha; un error forzado queda en `exec_steps` en el paso correcto.
- [ ] Auditoría: `created_by`, `updated_by` y `audit_log.changed_by` probados.
- [ ] SQL solo con parámetros; fechas con zona.
- [ ] Errores RFC 9457 con código estable.
- [ ] OpenAPI actualizado y cliente del front regenerado; adaptadores con tests.
- [ ] E2E de las páginas que lo usan en verde en modo local (fuera de las fallas conocidas).

### Cómo se mide el avance

No se estima esfuerzo en días-persona: la migración se **automatiza** (generador de esqueletos a partir de las fichas de cada workflow, Claude migrando página por página con la suite como control). El avance se mide por lo cerrado:

- **Features de la fase** (`fX-featX.Y`), cada una con su commit, su reporte de la suite y su fila en la planilla Tests-Backend.
- **Rutas migradas** en `inventario/seguimiento.csv` (estado por endpoint) y en `/_gateway/routes`.
- **Olas cerradas**: todas sus páginas en verde con la definición de terminado.

## 4. Fases 2 y 3 · Preparación y corte

Detalle en [09](09-multitenant.md#5-consolidación-de-las-bases). Por cliente: ensayo completo con su copia anonimizada (carga en la base multitenant, conversión de ids y de fechas, verificación con sumas de control y E2E), y después el corte en una ventana programada. El silo viejo queda apagado e intacto 30 días como vuelta atrás. Orden: `test` → un cliente piloto → el resto.

## 5. Estrategia de pruebas

| Tipo | Qué prueba | Cómo |
| --- | --- | --- |
| **Unitarias** | Reglas de negocio puras (montos, fechas, numeración, validaciones) y adaptadores del front | pytest sin base; vitest o tests de Node para los adaptadores |
| **Integración** | Servicios y repositorios contra Postgres real con el esquema de Alembic | testcontainers (Postgres y Redis); cada test en una transacción que se descarta; polyfactory |
| **Contrato** | El OpenAPI se cumple en todas las rutas | Schemathesis en la CI |
| **Paridad de negocio** | Mismo efecto que n8n de DEV para el mismo caso | [05](05-compatibilidad-con-n8n.md#4-paridad-por-resultado-de-negocio); los casos que escriben limpian lo que crean |
| **Permisos** | Para cada ruta: sin token 401, sin permiso 403, con permiso 2xx; reglas por fila | Generadas desde `require(...)` |
| **Cobertura de permisos** | Ninguna ruta sin declarar; ninguna ruta del front sin decisión | Test sobre la app y `seguimiento.csv` |
| **Aislamiento** | Un usuario de un tenant no ve ni toca datos de otro | Dos tenants en la base de pruebas; desde el primer módulo |
| **Auditoría** | `created_by`/`updated_by`, `audit_log.changed_by` y `request_id` | Helper `assert_audited(table, id, user)` |
| **Registro de ejecución** | Los `step()` cubren los nodos de la ficha; un error forzado marca el paso | Comparación con la ficha + inyección de fallas |
| **Transacción y outbox** | Falla en el último paso → nada escrito y nada encolado | Inyección de fallas por paso |
| **Jobs** | Idempotencia, lock, zona horaria del tenant, reintentos | Reloj simulado (`time-machine`) |
| **Fechas** | Lectura y escritura en el borde según `legacy_columns.py`; «hoy» en la zona del tenant | Casos a las 22:00 de Montevideo, cambios de mes |
| **Seguridad** | Inyección SQL, tokens vencidos o revocados, límites de pedidos, subidas maliciosas | Casos fijos por tipo de parámetro |
| **E2E** | La app completa con el backend nuevo | Los specs de Playwright de `e2e/migration-suite.json` en modo local |
| **Carga** | Agenda, búsquedas de pacientes, reportes | k6 contra DEV con volumen de un cliente grande |

**Cobertura mínima:** 85 % de líneas en `modules/*/service.py` y 100 % de rutas con tests de permisos.

**Datos de prueba:** copia de DEV anonimizada (script en `scripts/db/`) para los ensayos; factories para integración.
