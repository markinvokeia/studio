# 11 · Decisiones y riesgos

## 1. Decisiones propuestas (a confirmar)

Cada una con la alternativa principal. Las marcadas **(confirmar)** cambian el plan si se deciden distinto.

| # | Decisión | Alternativa | Por qué esta |
| --- | --- | --- | --- |
| D1 | **Migración gradual por rutas detrás de un gateway** | Reescribir todo y cambiar de golpe | Vuelta atrás por ruta y por cliente sin desplegar; valor desde la primera ola; el riesgo se reparte |
| D2 | **FastAPI + SQLAlchemy 2 async** | Django + DRF | El esquema ya existe y lo maneja Liquibase (el ORM de Django quiere ser dueño del esquema); FastAPI encaja con dependencias por request (auth, permiso, tenant, transacción) y genera el OpenAPI para el front |
| D3 | **Liquibase sigue siendo la fuente del esquema** | Alembic | Una sola herramienta de migración; Liquibase ya está en todos los clientes |
| D4 | **Procrastinate (cola en Postgres)** | Celery + Redis | Encolar dentro de la transacción; sin infraestructura nueva |
| D5 | **Registro de ejecución propio en la base** (`exec_runs`, `exec_steps`) + logs JSON; OpenTelemetry y Sentry como complemento | Solo un APM externo | Reproduce lo que da n8n (pasos con nombre del nodo, entrada y salida) dentro de la app, en las pantallas que ya existen |
| D6 | **Permisos como bitset en el token + versión** | Lista de códigos en el token; o solo roles | La lista pesa ~10–12 KB; el bitset ~80 caracteres y con `pv` se revocan cambios en menos de un minuto |
| D7 | **Mantener las funciones de la base** que ya existen y llamarlas desde Python | Reescribirlas en Python | Ya son transaccionales y están probadas; se reescriben solo si molestan (por ejemplo para RLS o tests) |
| D8 | **Reproducir los contratos de n8n tal cual** y mejorarlos después | Aprovechar la migración para limpiar las respuestas | Separar «migrar» de «cambiar» es lo que permite probar con doradas y volver atrás |
| D9 | **PydanticAI** para agentes | LangChain/LangGraph | Herramientas y salidas tipadas, menos capas; el diseño actual (lista cerrada, validación) encaja directo |
| D10 | **Monorepo con pnpm + uv** | Repos separados | Un PR para contrato, backend y front; un catálogo de permisos |
| D11 | **Entidad `tenant`** (tabla `tenants`, columna `tenant_id`) **(confirmar)** | «client»/`client_id`, como se pidió | Evita confundirla con pacientes, `clinic`, `clinics` y `clinic_id`. Si se prefiere `client_id`, se cambia el nombre y nada más |
| D12 | **IDs con desplazamiento por tenant en `bigint`** **(confirmar)** | PK compuesta; UUID v7 | Determinístico, verificable y sin tabla de mapeo ([09](09-multitenant.md#4-ids)) |
| D13 | **Multitenant después de la fase 1, pero con el código preparado desde el día uno** | Multitenant primero | Evita tocar las 1.057 consultas de n8n |
| D14 | **Correcciones urgentes en n8n ya** (U1–U8) | Esperar a migrar | Hay datos clínicos expuestos hoy |
| D15 | **Agentes de IA al final** (ola 11), con opción de dejarlos un tiempo en n8n llamando a la API | Migrarlos primero | Usan como herramientas los servicios de todas las olas |

## 2. Preguntas abiertas

1. ¿La copia de `sync_workflows_invokeia` es de DEV, de `test` o de un cliente? ¿Cuánto difieren las instancias entre sí? (Lo responde la fase 0.)
2. ¿Qué PDFs genera todavía el backend, si el front ya imprime localmente presupuestos, facturas y pagos (`usePrintDocument`)?
3. ¿Siguen en uso los canales del agente interno por Telegram, Gmail y Evolution, o solo el chat web y WhatsApp?
4. ¿Los módulos de nóminas y órdenes de estudio (con workflows en n8n pero sin rutas en esta rama del front) están en otra rama o se dejaron? ¿Entran en la fase 1?
5. ¿Hay requisitos legales de retención para historia clínica y auditoría en Uruguay y en los demás países de los clientes? (Afecta la limpieza y la baja de clientes.)
6. ¿Dónde se aloja la instalación multitenant (los servidores actuales o una nube con base administrada)?
7. Proveedor de cobro y facturación electrónica para la fase 4.
8. Días de prueba por defecto y qué queda limitado durante la prueba.

## 3. Riesgos

| # | Riesgo | Prob. | Impacto | Mitigación |
| --- | --- | --- | --- | --- |
| R1 | Un contrato implícito de n8n (forma, tipos, fechas) rompe una pantalla | Alta | Medio | Doradas por endpoint, shadow en lecturas, canary en escrituras, E2E por página, vuelta atrás por ruta |
| R2 | Un workflow distinto en un cliente (personalización no documentada) | Media | Alto | Inventario y diff por instancia en la fase 0 y antes de cada ola |
| R3 | Lógica duplicada entre n8n y Python durante la convivencia (subflujos, crons) | Alta | Medio | Subflujos de n8n como adaptadores a la API; `job_ownership`; llamadas internas por el gateway |
| R4 | Doble ejecución de un cron (n8n y Python) | Media | Medio | `job_ownership` y desactivar el cron de n8n en el mismo paso |
| R5 | La estimación se queda corta (olas 10 y 11) | Media | Medio | Recalibrar al cerrar olas 2 y 5; los agentes pueden quedar en n8n llamando a la API |
| R6 | Permisos más estrictos en el backend dejan a usuarios sin acceso a algo que hoy usan | Media | Medio | Permisos nuevos asignados a los roles que hoy ven la pantalla; canary con usuarios internos; registro de 403 por endpoint con alerta |
| R7 | Datos ya inconsistentes por escrituras a medias del pasado | Alta | Medio | Consultas de diagnóstico por módulo antes de migrarlo (huérfanos, totales que no cierran) y script de reparación revisado |
| R8 | Fuga de datos entre clientes en multitenant | Baja | Muy alto | RLS + filtro en la app + tests de aislamiento desde la fase 1 |
| R9 | Corte de un cliente a multitenant sale mal | Baja | Alto | Ensayo por cliente, sumas de control, silo intacto 30 días |
| R10 | Rendimiento peor que n8n en algún endpoint | Baja | Medio | Línea de base del gateway, pruebas de carga, índices |
| R11 | Cambios de proveedor de IA o de precios | Media | Bajo | Proveedores intercambiables por configuración; registro de consumo |
| R12 | Conocimiento concentrado en pocas personas | Media | Alto | Fichas por flujo, `n8n_map.py`, este plan y revisiones cruzadas |
