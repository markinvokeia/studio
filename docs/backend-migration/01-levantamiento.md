# 01 · Levantamiento: qué hay hoy

Fuente: `sync_workflows_invokeia/workflows` (copia diaria de n8n), `src/` del front, `database/` (Liquibase) y el repo de despliegue `n8n_invokeia_deploy`. Las cifras exactas y el detalle por endpoint están en [inventario/](inventario/resumen.md).

## 1. Cómo está armado

```
Navegador (Next.js, una imagen por cliente con config en runtime)
   │  HTTPS, Bearer JWT en localStorage
   ▼
n8n del cliente (n8n 2.27.4, un contenedor por cliente)  ──►  Postgres 17 del cliente
   │                                                            (datos de la app y de n8n)
   ├─► Gotenberg del cliente (HTML → PDF)
   ├─► Event Pusher (SSE, compartido; recibe client_id)
   └─► Gmail, Google Drive/Calendar/Sheets, WhatsApp Cloud, YCloud, Evolution API,
       Telegram, ElevenLabs, Tavily, BROU, GitHub, Gemini y OpenAI
```

- **Un silo por cliente.** `clients-manifest.json` lista 10 instancias (`test`, `clinicadebrackets`, `bracketsup`, `clinicaimagen`, `clinicaimagen-test`, `gianina`, `gomila`, `amani`, `fatou`, `sgdentalstudio`) repartidas en 3 servidores. Cada una tiene su Postgres, su n8n, su front, su Gotenberg y su pgAdmin detrás de un Nginx compartido.
- **El front** usa un único `baseUrl` (`getWebhookBaseUrl()`) y rutas planas de `src/constants/routes.ts` (529 constantes). Esto es lo que permite migrar ruta por ruta detrás de un gateway (ver [05](05-compatibilidad-con-n8n.md#3-convivencia-con-n8n-en-dev)).
- **La base** se versiona con Liquibase (`database/`): una línea base de 88 tablas y ~190 scripts numerados, con 91 funciones PL/pgSQL y 7 vistas. Los módulos nuevos (periodontograma, órdenes de laboratorio, archivos del paciente) ya tienen su lógica en funciones de la base (`perio_exam_save`, `lab_order_save`, `patient_file_register`…).
- **Los workflows** se despliegan copiándolos desde un repo de Git al iniciar n8n (`N8N_IMPORT_ON_START`). La copia diaria es `sync_workflows_invokeia`, y las versiones editadas en DEV se guardan en `n8n-workflows/` (ver CLAUDE.md, «Workflows de n8n»).

## 2. Números

| | Cantidad |
| --- | --- |
| Workflows | 255 (72 archivados, 161 activos) |
| Nodos en workflows activos | 4.355 |
| Webhooks activos | 564 (494 con JWT, 70 sin autenticación) |
| Nodos SQL (Postgres) activos | 1.057 (918 consultas libres, 72 updates, 34 deletes, 28 selects, 5 upserts) |
| Nodos Code (JS) activos | 675, con ~1,1 millones de caracteres |
| Nodos de IA activos | 135 (agentes LangChain, Gemini, OpenAI, memoria en Postgres) |
| Crons activos | 11 (más 3 inactivos) |
| Otros disparadores | Chat, Telegram, Gmail, WhatsApp, un `LISTEN` de Postgres y 8 manuales (importaciones) |
| Páginas del front | 105 |
| Códigos de permiso | 475 definidos, 357 usados en el front, 118 sin uso |
| Tests E2E (Playwright) | 70 specs en 19 carpetas, ~1.500 casos |

Complejidad de los webhooks activos (pasos + escrituras + código + IA + externos): **436 S · 93 M · 30 L · 5 XL**.

### Por módulo

| Ola | Módulo | Webhooks | S/M/L/XL | Sin auth | 2+ escrituras | IA |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Autenticación y sesión | 9 | 4/4/1/0 | 4 | 0 | 0 |
| 1 | Licencias | 5 | 3/2/0/0 | 0 | 0 | 0 |
| 2 | Asistente, ayuda y voz | 15 | 7/6/2/0 | 0 | 0 | 3 |
| 2 | Configuración y catálogos | 87 | 82/5/0/0 | 5 | 2 | 0 |
| 3 | Usuarios, pacientes, roles y permisos | 51 | 47/2/2/0 | 3 | 1 | 1 |
| 4 | Reportes y panel gerencial | 26 | 25/1/0/0 | 0 | 0 | 0 |
| 5 | Agenda y citas | 54 | 35/13/5/1 | 6 | 10 | 0 |
| 6 | Historia clínica y módulos clínicos | 92 | 72/19/0/1 | 6 | 2 | 1 |
| 7 | Ventas, facturación, pagos y caja | 81 | 65/11/5/0 | 1 | 8 | 0 |
| 8 | Alertas y notificaciones | 35 | 32/2/1/0 | 0 | 1 | 0 |
| 9 | Nóminas | 48 | 46/1/1/0 | 2 | 1 | 0 |
| 9 | Portal del paciente y públicos | 23 | 12/9/2/0 | 10 | 3 | 0 |
| 10 | Integraciones externas (`_external`, WhatsApp) | 31 | 5/17/7/2 | 28 | 10 | 2 |
| 10 | Importaciones | 3 | 0/0/3/0 | 2 | 1 | 0 |
| 11 | Agentes conversacionales | 4 | 1/1/1/1 | 3 | 1 | 2 |

Los cinco XL son `POST /appointments/upsert`, `POST /sesiones/upsert`, `POST /agent-tools/order-confirm-and-book`, `POST /wa-message-received` y `POST /api/chat/message` (más los disparadores de canal de *Main 2*).

## 3. Patrones de n8n que hay que entender antes de migrar

| Patrón | Dónde | Qué implica |
| --- | --- | --- |
| **Workflows «paraguas»** con decenas de webhooks | *Web APIs* (50), *All Sales Quote endpoints* (47), *All Appointment Workflows* (38), *Users Workflows* (36) | Un archivo no es un endpoint. La unidad de migración es el webhook (la entrada), no el workflow |
| **Subflujos como funciones** | *Events* (38 llamadas), *Send Email*, *Attachements CRUD*, *Get or Create Drive Folder*, *Is Cash session active*… | Son la base de los servicios reutilizables (ver [subflujos-comunes](inventario/subflujos-comunes.md)) |
| **132 llamadas a subflujos con `convertFieldsToString`** | Varios, por ejemplo *Billing* hace `JSON.parse` de su entrada | Los objetos viajan como texto JSON. En Python son objetos tipados: no se reproduce, pero hay que leer bien qué espera cada subflujo |
| **HTTP de n8n a n8n** | 25 nodos llaman a webhooks del propio n8n (`$env.N8N_URL`, hosts fijos de easypanel) | Composición por HTTP, sin transacción y con token propio. En Python es una llamada a función |
| **Respuesta = salida del último nodo** | 165 webhooks (`responseMode: lastNode`): 93 devuelven todos los ítems (array) y 75 el primero (objeto) | Define si el front recibe `[...]` o `{...}`. Es un contrato implícito (ver [05](05-compatibilidad-con-n8n.md)) |
| **`alwaysOutputData`** | 411 nodos | Un SELECT vacío igual produce un ítem `{}`. Cambia lo que se responde cuando no hay datos |
| **`continue on fail`** | 526 de 1.057 nodos SQL | Si el SQL falla, el flujo sigue con un ítem de error. Sin transacción, eso deja datos a medias |
| **SQL con `{{ }}`** | 90 nodos (49 webhooks), sobre todo *Treatment Sequences* (22), *Web APIs* (11) y *Prescriptions* (9) | El valor se pega en el texto del SQL: inyección posible. En Python siempre van parámetros |
| **Lógica en funciones de la base** | 64 funciones llamadas desde n8n (`perio_*`, `lab_order_*`, `patient_file_*`, `reminders_materialize_all`, `generate_sequence_value`…) | Se pueden seguir llamando tal cual desde Python. Es la parte más fácil de migrar |
| **Hooks por cliente** | *Hooks Dispatcher* + tablas `hook_registry`, `hook_events`, `hook_execution_log` | Extensiones por cliente (por ejemplo `invoice.after_upsert`). Hay que mantener el mecanismo (ver [06](06-jobs-e-integraciones.md#3-hooks)) |
| **Eventos en vivo** | Subflujo *Events* → `EVENT_PUSHER_URL/events/push` con `client_id` | El backend publica en el mismo servicio SSE; el front no cambia |
| **Zona horaria** | 151 workflows con la zona por defecto, 10 con `America/Montevideo`; el contenedor tiene `GENERIC_TIMEZONE=America/Montevideo` | Las fechas sin zona se interpretan con la hora de Montevideo. En multitenant la zona es del cliente |
| **Variables de entorno** | `N8N_URL` (46 usos), `YCLOUD_WHATSAPP_FROM`, `ALERT_SYSTEM_USER_ID`, `GOTENBERG_URL`, `EVENT_PUSHER_*`, `CLIENT_ID` | Van a la configuración del backend (y, en multitenant, a la configuración del cliente) |

## 4. Hallazgos

Ordenados por gravedad. Los de seguridad se detallan en [03](03-seguridad.md).

### Seguridad

1. **Sin autorización en el backend.** 494 webhooks validan la firma del JWT y ninguno más: solo *Users Workflows* llama a *Check security* (la consulta a `v_user_permissions`). Un usuario con cualquier rol puede llamar a cualquier endpoint, incluidos los de roles, usuarios, caja y configuración.
2. **Endpoints sin autenticación que exponen o modifican datos.** Recetas (`/patient-prescriptions`, `/prescription-templates` con sus `upsert` y `delete`, además con SQL interpolado), `/users/patients_noauth`, `/users/doctors_noauth`, `/users_appointments_noauth`, `/appointments/upsert_noauth`, `/appointments/delete_noauth`, `/cash-session/totales`, `/payroll/categories/upsert`, `/payroll/contracts/delete`, `/system/data-import` y `/create-payments-import`. Hay que confirmar en cada instancia si la copia es la misma.
3. **El token no vence.** El nodo JWT firma `{ userId, email, expiresIn: '24h' }`: `expiresIn` queda como dato y no hay `exp`. Un token filtrado sirve para siempre.
4. **El logout no revoca.** Se escribe en `token_blacklist`, pero ningún webhook la consulta.
5. **Contraseñas en SHA-256 sin sal** (en base64). Es rápido de romper por fuerza bruta si se filtra la tabla.
6. **Integraciones de máquina a máquina sin firma.** Las herramientas del agente de WhatsApp (`/agent-tools/*`, 15 rutas) y los webhooks de mensajes (`/wa-message-*`) no validan quién llama. Los `_external` validan una API key dentro del flujo (`x-api-key`), no en el webhook.
7. **Datos sensibles en los workflows.** Hay un token de ejemplo y un `user_id` fijo de prueba dentro de nodos (*Is Cash session active*). Hay que limpiarlos de la copia y del historial de Git del repo de sync.
8. **Protección del front que depende solo del menú.** Algunas páginas no chequean permisos adentro (por ejemplo `/cashier/sessions`, `/cashier/cash-points`, `/config/services`, `/communications`) y su ítem de menú tampoco tiene `requiredPermission`. Ver [permisos-por-pantalla](inventario/permisos-por-pantalla.md).

### Integridad de datos

9. **No hay transacciones.** 40 endpoints escriben en 2 o más pasos (citas, sesiones clínicas, facturas, pagos con reasignación, cierre de caja, cálculo de nómina, alta de pacientes del portal, reservas de WhatsApp). Si un paso del medio falla, los anteriores quedan escritos.
10. **Errores que se tragan.** En 191 webhooks hay al menos una escritura con *continue on fail*. El usuario puede ver «ok» con la mitad de los datos guardados.
11. **Auditoría incompleta.** El trigger `log_changes_function()` escribe `audit_log` en las tablas Tier 1, pero `created_by`/`updated_by` dependen de que cada workflow los mande, y `app.current_user_id` nunca se setea (la migración 084 lo documenta). Fuera del Tier 1, `changed_by` queda en NULL.
12. **IDs enteros por instancia.** 64 de las 88 tablas base tienen PK `INTEGER` serial (y 13 `BIGINT`). Al juntar clientes en una sola base, los ids chocan (ver [09](09-multitenant.md#4-ids)).
13. **Divergencia posible entre clientes.** Cada instancia tiene su copia de workflows y su esquema. Antes de migrar un módulo hay que comparar las instancias (fase 0).

### Operación y observabilidad

14. **Sin flujo de errores global.** Ningún workflow tiene `errorWorkflow`. Lo que falla queda solo en la lista de ejecuciones de n8n de esa instancia.
15. **Logs repartidos.** `error_logs`, `access_logs`, `hook_execution_log`, `external_api_log` y las ejecuciones de n8n (con limpieza diaria por cron). No hay un id de correlación que una el request del front con lo que pasó.
16. **Crons cada minuto** (*Reminders*, sincronización desde Google Calendar en *All Appointment Workflows*) sin lock: si una corrida tarda más de un minuto, se superpone con la siguiente.
17. **La limpieza de logs no hace lo que parece.** *Clean logs schedule* y *Alert Clean Logs Scheduler* borran con `WHERE fecha > NOW() + días × $1`, es decir, lo **más nuevo** que el corte. Además, *Clean logs schedule* toma `value` de la primera fila de `system_configurations` sin filtrar por clave. Con el valor por defecto (180) no borra nada; con un valor negativo borraría lo reciente, `audit_log` incluido. Hay que revisar el valor en cada instancia y corregirlo ya.

### IA

18. **Dos proveedores, muchos modelos.** Gemini (`gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-3-flash-preview`, `gemini-2.0-flash`) y OpenAI (`gpt-6-luna`, `gpt-5.6-luna`), más transcripción de audio. No se registra el consumo de tokens por cliente ni por función.
19. **Un agente gerente con 15 sub-agentes** (*Main 2*): cada mensaje pasa por al menos dos LLM (el gerente y el sub-agente). Es el principal lugar donde ahorrar (ver [07](07-ia-y-agentes.md)).
20. **El patrón híbrido ya existe** en voz (`docs/voz-patron-hibrido.md`): primero un intérprete local, y la IA solo si no alcanza, con lista cerrada. Es el modelo a extender al backend.

## 5. Lo que juega a favor

- **El front ya concentra el acceso a la API** en `services/api.ts` + `routes.ts`, con un solo `baseUrl` y manejo de errores uniforme.
- **El modelo de permisos está completo y es fino** (475 códigos por acción, roles, `v_user_permissions`, `/auth/me` con los permisos), y el front lo aplica en cada botón. Falta replicarlo atrás, no inventarlo.
- **El esquema ya está versionado** (Liquibase), con triggers de auditoría genéricos que funcionan en cuanto alguien setea el actor.
- **Muchos módulos recientes ya tienen la lógica en SQL** (funciones), así que migrarlos es casi mecánico.
- **Hay ~1.500 casos E2E** (70 specs) que sirven de red de regresión: si siguen pasando con el backend nuevo, el contrato se mantuvo.
- **El mapa del producto** (`src/generated/help-catalog.json`, ~1,5 MB por idioma) describe pantallas, acciones y guías. Es la base para resolver preguntas sin LLM.
