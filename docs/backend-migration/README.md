# Migración del backend: de n8n a Python multitenant

Plan para pasar el backend de Invoke IA, que hoy son workflows de n8n, a un backend en Python **multitenant** dentro de un monorepo junto con el front. En DEV se migra de a poco, módulo a módulo, con un contrato REST nuevo y sin tocar las páginas; producción cambia una sola vez por cliente, cuando todo está hecho y probado. Después viene el autoregistro con período de prueba.

> **Estado:** Fase 0 en curso (entorno local, gateway, suite de pruebas y Swagger hechos). Las decisiones vigentes están en [11 · Decisiones y riesgos](11-decisiones-y-riesgos.md), que manda sobre el resto. Las cifras salen del inventario generado el 14/12/2026 a partir de `sync_workflows_invokeia/workflows`.

## Cómo leer esta carpeta

| Documento | Para qué sirve |
| --- | --- |
| [01 · Levantamiento](01-levantamiento.md) | Qué hay hoy: números, módulos, patrones de n8n y hallazgos (seguridad, datos, errores) |
| [02 · Arquitectura objetivo](02-arquitectura-objetivo.md) | El monorepo, el backend Python por capas, las librerías y cómo se organiza el código reutilizable |
| [03 · Seguridad](03-seguridad.md) | Autenticación, token con permisos, autorización por endpoint, endpoints públicos y correcciones urgentes |
| [04 · Transacciones, trazas y errores](04-transacciones-trazas-y-errores.md) | Unidad de trabajo, auditoría, el registro de ejecución paso a paso (el equivalente a la vista de ejecuciones de n8n) y el formato de errores |
| [05 · Contrato REST y convivencia](05-compatibilidad-con-n8n.md) | El REST nuevo, los adaptadores del front que evitan tocar páginas, la paridad por resultado de negocio y cómo se convive con n8n en DEV |
| [06 · Jobs e integraciones](06-jobs-e-integraciones.md) | Crons, colas, eventos, hooks, PDF, correo, WhatsApp, Drive y demás servicios externos |
| [07 · IA y agentes](07-ia-y-agentes.md) | Capa de LLM, agentes, memoria, consumo de tokens y cómo ahorrar con reglas e índices locales |
| [08 · Plan de fases y pruebas](08-plan-de-fases-y-pruebas.md) | Fases, olas por módulo, el procedimiento página por página, la definición de terminado y la estrategia de tests |
| [09 · Multitenant](09-multitenant.md) | Una sola base para todos los clientes; el corte a producción de cada cliente es su paso a multitenant; clientes grandes con servidor propio |
| [10 · Autoregistro y prueba](10-autoagendamiento-y-trial.md) | Fase 3: alta sola de clínicas nuevas, prueba configurable y la puerta al cobro |
| [11 · Decisiones y riesgos](11-decisiones-y-riesgos.md) | **Las decisiones vigentes** (14/12/2026), preguntas abiertas y riesgos |
| [12 · Modelo de fechas](12-modelo-de-fechas.md) | UTC y zona de la clínica; cómo se convive con n8n en DEV y cómo se convierten las columnas en el corte |
| [apps/api](../../apps/api/README.md) | **El backend.** Entorno local (front y backend en localhost, base de DEV), pruebas y reportes de paridad n8n ↔ local por etapa |
| [inventario/](inventario/resumen.md) | **Generado.** Endpoints, fichas por workflow con sus pasos, subflujos comunes, permisos y la planilla de seguimiento |

## El inventario se regenera

```bash
pnpm migration:inventory                 # lee sync_workflows_invokeia/workflows
pnpm migration:inventory --src <carpeta> # otra copia (por ejemplo la de una instancia de cliente)
```

El script (`scripts/migration/build-inventory.mjs`) solo lee: no toca n8n ni la base. Genera:

- `inventario/resumen.md`: los números de este plan.
- `inventario/endpoints.md`: un renglón por webhook con autenticación, pasos, lecturas y escrituras SQL, flags de riesgo, complejidad, módulo y ola.
- `inventario/flujos/<workflow>.md`: **la referencia del flujo original**. Para cada entrada (webhook, cron, subflujo) lista los nodos en orden, qué hace cada uno y qué pasa si falla. El código nuevo implementa esos pasos con el mismo nombre (ver [04](04-transacciones-trazas-y-errores.md#2-registro-de-ejecución-paso-a-paso)).
- `inventario/subflujos-comunes.md`: subflujos y herramientas de agente reutilizados, con el destino propuesto en el backend.
- `inventario/permisos-por-pantalla.md` y `inventario/permisos-por-endpoint.md`: punto de partida para la matriz endpoint → permiso.
- `inventario/seguimiento.csv`: una fila por endpoint o disparador con `estado = pendiente`. Se importa a una planilla o al tablero y se va marcando. **Nada se da por migrado si no está en esta planilla.**

## Resumen en diez líneas

1. **Tamaño:** 255 workflows (161 activos), 4.355 nodos activos, **564 webhooks activos**, 1.057 nodos SQL, ~1,1 millones de caracteres de JavaScript en nodos Code y 11 crons.
2. **El 77 % de los webhooks es chico** (436 S, 93 M, 30 L, 5 XL). El riesgo está concentrado en citas, sesiones clínicas, facturación, WhatsApp y los agentes.
3. **La autorización hoy vive solo en el front.** 494 webhooks validan la firma del JWT, pero solo 2 consultan los permisos del usuario. Cualquiera con un token válido puede llamar a cualquier endpoint.
4. **El token no vence:** lleva `expiresIn` como dato, no como `exp`. El logout escribe en `token_blacklist`, pero nadie la consulta. Las contraseñas están en SHA-256 sin sal.
5. **Hay 70 webhooks sin autenticación.** Algunos son públicos a propósito (login, portal). Otros exponen datos clínicos o permiten escribir: recetas (lectura, alta y baja, con SQL interpolado), pacientes, citas y nómina. Se corrigen **ya, en n8n**, sin esperar la migración.
6. **No hay transacciones:** 2 de 1.057 nodos SQL usan BEGIN/COMMIT, 40 endpoints escriben en 2 o más pasos y 526 nodos SQL siguen de largo si fallan. El backend nuevo hace cada operación en una sola transacción.
7. **Contrato REST nuevo** (`/v1`, OpenAPI, cliente TS generado, errores RFC 9457), uniendo en una sola operación las llamadas que hoy se encadenan. **Las páginas no se tocan:** adaptadores en `api.ts` traducen cada ruta vieja migrada al REST nuevo.
8. **En DEV se migra de a poco** detrás de un gateway que reenvía a n8n de DEV lo que falta, y cada paso se prueba por **resultado de negocio** contra n8n. **Producción cambia una sola vez** por cliente, al final.
9. **Cada paso queda registrado** con el nombre del nodo original, la duración, el resultado y el error, en tablas que sobreviven al rollback. Así se mantiene lo que hoy da la vista de ejecuciones de n8n.
10. **Multitenant es la prioridad:** el backend nace con el tenant en cada request y cada job, y el corte de cada cliente es su carga en la base multitenant (con la conversión de fechas a UTC + zona de la clínica). Stack: FastAPI, SQLAlchemy async, **Alembic**, **Redis**, **Taskiq** con outbox en Postgres, PydanticAI con perfiles por tarea.
