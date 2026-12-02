# Órdenes de estudio — vista "Estados" (tablero) y asignación

La bandeja de órdenes de estudio suma una segunda vista, **Estados**: un tablero con una columna por estado de la orden, en el orden en que avanza. Recepción ve las órdenes agrupadas, las mueve arrastrándolas y las asigna a un responsable para que las revise.

## Los nueve estados

`Borrador → Confirmada → Agenda pendiente → Agendada → Paciente presente → En ejecución → Estudio completado → Entregada`, más `Cancelada`.

Se guardan en `study_orders.status` (migración 186). `board_status` es el mismo valor. Cada columna muestra su total. No hay tope por columna: cada una trae 20 tarjetas y, al llegar a su final con el scroll, pide las 20 siguientes de esa columna sola (`column` + `offset`), con un botón "Cargar más" de respaldo. Al recargar después de una acción se vuelve a pedir lo que ya estaba a la vista (hasta 200 por columna). "Ordenar por" (en la barra, se recuerda por navegador) define el orden dentro de cada columna (`sort`): prioridad (atrasadas primero, después las más recientes; es el default), fecha de envío, paciente, doctor (solo en la bandeja de la clínica), sede o número de orden. La columna Cancelada arranca plegada; el plegado se recuerda por navegador.

| Desde | Puede pasar a |
|---|---|
| Borrador | Confirmada, Cancelada |
| Confirmada | Agenda pendiente, Agendada, Cancelada |
| Agenda pendiente | Agendada, Cancelada |
| Agendada | Paciente presente, Agenda pendiente, Cancelada |
| Paciente presente | En ejecución, Agendada, Agenda pendiente, Cancelada |
| En ejecución | Estudio completado, Paciente presente, Agenda pendiente |
| Estudio completado | Entregada, En ejecución, Agenda pendiente |
| Entregada, Cancelada | finales |

- **Toda orden nace en Borrador** (RF-04) y la clínica ve todos los borradores para revisarlos y confirmarlos. Confirmar es siempre un paso aparte.
- **Única definición:** la función `study_order_transition_allowed(from, to)`. Un trigger rechaza cualquier otro cambio (`SO409`); la API responde 409.
- **Las citas mandan** de Agendada a Estudio completado: `study_order_sync` recalcula cuando cambia una cita. Si la cita saltea pasos, el historial los registra con `automatic: true`. Una inasistencia no cancela: vuelve a Agenda pendiente.
- **Historial:** cada cambio deja un evento `status_changed` en `study_order_events` con `from`, `to` y quién lo hizo. Se ve en la pestaña Orden (pasos) y en la actividad.
- **Tomar** (`acknowledge`) ya no cambia el estado.

## Línea de etapas

La pestaña Orden muestra las ocho etapas en una línea; la cabecera del detalle, un botón con el **siguiente paso**. El desplegable de al lado trae las alternativas y volver atrás. De Agendada en adelante el botón cambia el estado de la **cita** (`APPOINTMENTS_UPDATE`) y la orden la sigue; si la cita no es de hoy, pide confirmación.

## Arrastrar y soltar = la acción real

Soltar una tarjeta dispara la misma acción que el menú Acciones, con sus confirmaciones y permisos.

| De → a | Acción | Permiso |
|---|---|---|
| Borrador → Confirmada | Confirmar (pide confirmación) | `STUDY_ORDERS_SUBMIT` |
| Confirmada → Agenda pendiente | Pasar a agenda pendiente | `STUDY_ORDERS_SCHEDULE` o `STUDY_ORDERS_ACKNOWLEDGE` |
| Confirmada / Agenda pendiente → Agendada | Abre el agendado en la agenda | `STUDY_ORDERS_SCHEDULE` |
| Estudio completado → Entregada | Entregar (pide confirmación) | `STUDY_ORDERS_DELIVER` |
| Confirmada … Paciente presente → Cancelada | Anular (pide motivo) | `STUDY_ORDERS_CANCEL` (el derivador, solo si nadie la tomó) |

**Paciente presente**, **En ejecución** y **Estudio completado** no aceptan tarjetas: se llenan solas con las citas. Mientras se arrastra, las columnas válidas se resaltan; si se suelta donde no corresponde, un aviso explica por qué.

Accesible con teclado: barra espaciadora para tomar y soltar, flechas para mover, Escape cancela y Enter abre la orden. En pantallas táctiles se arrastra con una pulsación larga.

Cada tarjeta tiene un botón **Ver resumen** (ícono de ojo) con los datos principales de la orden. El clic en la tarjeta abre el detalle a pantalla completa.

## Asignación

- Se asigna quién **revisa** la orden, y se muestra como **Revisada por: …**. Solo se puede asignar a **staff**: usuarios activos con rol recepcionista, gerente o administrador, el mismo criterio que `get_users_filtered(p_only_staff)`.
- Se asigna con la acción **Asignar**, que está en las acciones de la fila de la lista, en la tarjeta del Tablero (en "Revisada por" o "Asignar"), en su resumen y en el menú Acciones del detalle. Hace falta el permiso nuevo `STUDY_ORDERS_ASSIGN`.
- El responsable recibe la notificación `study_order_assigned`, salvo que se la haya asignado él mismo.
- Queda en la línea de tiempo como evento `assigned` o `unassigned`, con quién la tenía antes.
- Filtro **Responsable** (todos, asignadas a mí, sin asignar) en la lista y en el tablero. También se puede abrir con `?assigned=me`.

## Despliegue

### Base de datos

El módulo se instala con tres migraciones, en orden, sobre una base al día con `main`. Reemplazan a las migraciones sueltas que tenía el módulo (tablas, eventos, técnicos, WhatsApp, asignación, nueve estados, hora de la clínica y sede al agendar). Las tres son idempotentes.

1. `database/scripts/185_20261202_study-orders-schema.sql`: tablas, columnas, claves, índices, triggers de fecha (hora de Montevideo) y de auditoría, y opciones del formulario.
2. `database/scripts/186_20261202_study-orders-states.sql`: matriz de los nueve estados, guarda SO409, historial con autor, `study_order_sync()` (toma la sede de la cita) y `v_study_orders_board` con `board_status = status`.
3. `database/scripts/187_20261202_study-orders-access.sql`: roles `operador` y `agente_ia`, permisos asignados **por nombre de rol** (administrador, gerente, super admin, recepcionista, medico, odontologo), rama `OPERADOR` en `get_users_filtered` (se agrega a la definición actual, no la reescribe), tipos de notificación del módulo (se suman a los que ya hay) y claves `whatsapp_orders_*` apagadas.

Aparte, y solo si hace falta:

- `073_20260906_study-orders-catalog-backfill.sql` carga el catálogo de la orden (12 categorías y sus servicios). Solo en una clínica que no lo tenga: si ya lo curó (borró o renombró servicios), recrea lo borrado.
- `132_20261014_study-order-chatter.sql` (mensajes, notas y seguidores) va después de las tres, cuando se encienda `chatter` en `STUDY_ORDERS_FEATURES`.

Si las órdenes confirmadas dejan de verse en el tablero, la vista quedó con la versión vieja (`board_status` derivado de las citas: `new`, `unscheduled`…). Volver a correr la 186.

### n8n y frontend

Van juntos con la base:

1. Importar todos los `n8n-workflows/study-orders-*.json` y `n8n-workflows/all-appointment-workflows.json`. Los de órdenes salen de `node scripts/n8n/generate-study-order-workflows.mjs` (SQL en `scripts/n8n/study-orders-sql.mjs`): hay que editar el generador, no los JSON.
2. Publicar el frontend.

Endpoints de la asignación: `GET /study-orders/board`, `POST /study-orders/assign` y `GET /study-orders/assignees`. `GET /study-orders` acepta `assigned=me|none|<uuid>`, y la lista y el detalle devuelven `assigned_to`, `assigned_to_name` y `assigned_at`.

«All Appointment Workflows» fija `settings.timezone = America/Montevideo`. Sin eso, `$now` sale con la zona de la instancia de n8n y la hora de creación de citas y notificaciones queda corrida.

Los flujos del agente de WhatsApp todavía usan el estado `submitted`: no activarlos hasta adaptarlos.

### Orden manual con frente y dorso (C09.1a)

- **Requisitos de la orden que carga la clínica:** paciente con ficha, sede y frente desde el borrador. Estudios y odontólogo pueden quedar para después; se exigen al confirmar (o se acepta confirmar sin odontólogo). No aplica a las órdenes de WhatsApp, importadas o cargadas por el odontólogo para sí mismo.
- **Imágenes:** `attachments` con `source_name` `study_order_front` / `study_order_back` y `source_id` = la orden. Solo se cambian en Borrador; cada cambio deja un evento `updated` en la actividad. Generador: `scripts/n8n/generate-study-order-image-workflows.mjs`.
- **Ficha del paciente:** pestaña Órdenes de estudio. Los borradores los ve quien tiene `STUDY_ORDERS_VIEW_ALL` o el odontólogo de la orden, y desde ahí se pueden editar.
- **Despliegue, sin migración:** importar los nuevos `study-orders-image-upload`, `-image-delete` y `-image-file`, reimportar `study-orders-list`, `-board`, `-detail`, `-upsert` y `-submit`, y publicar el frontend.
