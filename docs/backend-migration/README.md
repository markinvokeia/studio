# Migración del backend: de n8n a Python (y después a multitenant)

Plan para pasar el backend de Invoke IA, que hoy son workflows de n8n, a un backend en Python dentro de un monorepo junto con el front. La migración se hace por etapas, sin cortar el servicio y sin cambiar los contratos que ya consume el front. Después vienen el multitenant y el autoregistro con período de prueba.

> **Estado:** análisis y plan. Todavía no hay código del backend nuevo. Las cifras salen del inventario generado el 14/12/2026 a partir de `sync_workflows_invokeia/workflows`.

## Cómo leer esta carpeta

| Documento | Para qué sirve |
| --- | --- |
| [01 · Levantamiento](01-levantamiento.md) | Qué hay hoy: números, módulos, patrones de n8n y hallazgos (seguridad, datos, errores) |
| [02 · Arquitectura objetivo](02-arquitectura-objetivo.md) | El monorepo, el backend Python por capas, las librerías y cómo se organiza el código reutilizable |
| [03 · Seguridad](03-seguridad.md) | Autenticación, token con permisos, autorización por endpoint, endpoints públicos y correcciones urgentes |
| [04 · Transacciones, trazas y errores](04-transacciones-trazas-y-errores.md) | Unidad de trabajo, auditoría, el registro de ejecución paso a paso (el equivalente a la vista de ejecuciones de n8n) y el formato de errores |
| [05 · Compatibilidad con n8n](05-compatibilidad-con-n8n.md) | Las rarezas de n8n que el front ya da por sentadas y que hay que reproducir; el gateway para migrar ruta por ruta |
| [06 · Jobs e integraciones](06-jobs-e-integraciones.md) | Crons, colas, eventos, hooks, PDF, correo, WhatsApp, Drive y demás servicios externos |
| [07 · IA y agentes](07-ia-y-agentes.md) | Capa de LLM, agentes, memoria, consumo de tokens y cómo ahorrar con reglas e índices locales |
| [08 · Plan de fases y pruebas](08-plan-de-fases-y-pruebas.md) | Fases, olas por módulo, el procedimiento página por página, la definición de terminado y la estrategia de tests |
| [09 · Multitenant](09-multitenant.md) | Fase 2: una sola base para todos los clientes, columnas de auditoría, aislamiento y consolidación de las instancias |
| [10 · Autoregistro y prueba](10-autoagendamiento-y-trial.md) | Fase 3: alta sola de clínicas nuevas, prueba configurable y la puerta al cobro |
| [11 · Decisiones y riesgos](11-decisiones-y-riesgos.md) | Decisiones tomadas y abiertas con pros y contras, y el registro de riesgos |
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
7. **Se migra por rutas detrás de un gateway**, sin big bang: el front apunta al backend nuevo, que atiende lo migrado y reenvía el resto a n8n. Cada ruta se puede volver a n8n con un cambio de configuración, por cliente.
8. **Los contratos no cambian.** Se reproducen las formas de respuesta de n8n (último nodo, arrays o un objeto, números como texto, fechas) con tests dorados grabados contra n8n.
9. **Cada paso queda registrado** con el nombre del nodo original, la duración, el resultado y el error, en tablas que sobreviven al rollback. Así se mantiene lo que hoy da la vista de ejecuciones de n8n.
10. **El backend nace preparado para multitenant** (contexto de cliente en cada request y cada job), así la fase 2 es consolidar datos y no reescribir código.
