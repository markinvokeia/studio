# Agente de WhatsApp: núcleo separado del canal y "Probar agente"

> Traído de la línea core (rama `test`) y adaptado a Kapso y a las órdenes de estudio de esta línea.
> **No se trajeron** la transcripción de audios ni las plantillas de seguimiento: llaman a YCloud. El
> seguimiento de esta línea es texto libre, sale de 9 a 20 y su espera tiene un tope de 23 h.

El agente de WhatsApp quedó separado del envío y la recepción por WhatsApp. Así se le puede escribir desde
la app (`/system/whatsapp-agent` → **Probar agente**) como si fuera un paciente, con el mismo agente que
atiende a los pacientes.

## Workflows

| Workflow | Qué hace |
| --- | --- |
| **WhatsApp Agent Core** (nuevo, sub-workflow) | El agente sin canal: config del agente → identidad → prompt (`Build Agent Context`) → agente con memoria y herramientas. Devuelve el texto crudo, el formato de WhatsApp, `pending` y las herramientas usadas. |
| **Whats App** (cambiado) | Solo el canal: webhook de Kapso, dedupe, debounce, pausa, horario, lock, landing, órdenes de estudio, envío, logs y seguimiento. En lugar del agente llama al Core (`Run Agent Core`). Los webhooks `agent-tools/*` siguen acá. |
| **WhatsApp Agent Sandbox** (nuevo) | Endpoints JWT de la prueba: `POST /whatsapp-agent/sandbox/sessions`, `POST …/message`, `GET …/session`, `POST …/resume`. Llama al Core con `channel=sandbox`. |

Entrada del Core (todo texto): `channel`, `session_key` (clave de la memoria: el teléfono en WhatsApp,
`sandbox:<sesión>` en la prueba), `phone`, `message_text`, `patient_id_override` (solo la prueba, para un
paciente sin celular), `config_override` (JSON con `whatsapp_agent_features` / `_hide_prices` /
`_instructions` / `_booking_service` que pisa lo guardado), `sandbox_session_id`, `orders_enabled` e
`intake_status` (los mandan el canal y la prueba; la prueba manda siempre `orders_enabled = true`).

### Qué no cambia para WhatsApp

- El canal llama al Core con `session_key = teléfono`: la memoria de las conversaciones existentes se conserva.
- El texto que se envía, el marcador `<<PENDING>>`, el seguimiento, la pausa, el horario y los avisos al
  equipo funcionan igual. Si el agente falla o no responde, el canal toma la misma rama de error que antes.
- Los webhooks de las herramientas solo leen las tablas de la prueba cuando llega un `sandbox_session_id`.
  El canal nunca lo manda, así que **el canal no necesita la migración 207**.

### Servicio de los turnos

El agente agenda todos los turnos nuevos con un solo servicio, el que define la duración. Se elige en la
pantalla («Servicio de los turnos», debajo de Funciones del agente) y se guarda en
`system_configurations.whatsapp_agent_booking_service = {"service_id": id | null}`.

- Sin la clave, o con `service_id` nulo, se usa el servicio llamado «Consulta general», como antes. El nombre se compara
  sin mayúsculas ni espacios de los extremos; si hay más de un servicio activo con ese nombre, se usa siempre
  el de menor id.
- Lo resuelven, con la misma regla, `Find Service` (check_availability) y `Find Service (Create Appointment)`
  en «Whats App», y `Get Booking Service` en el Core (para nombrarlo en el prompt). El agente ya no manda el
  servicio.
- Si el servicio no existe o está inactivo, check_availability y create_appointment responden
  `error_code: booking_service_missing` con un `configuration_error`: el agente no reintenta y deriva con
  handoff_to_human. Antes, crear la cita sin servicio la guardaba igual, sin servicio y con 30 minutos.
- La pantalla avisa en rojo cuando el servicio elegido, o «Consulta general», no está en el catálogo activo.

## Ambiente de prueba

- **Como quién se escribe:** un paciente o un número sin registrar. El agente identifica al remitente igual
  que en WhatsApp, por el celular normalizado. Un paciente sin celular se identifica por su ficha
  (`identity_mode = 'patient'`), y la pantalla avisa que por WhatsApp no podría escribir. También hay aviso si
  el celular está compartido (el agente deriva), si lleva a otra ficha, o si el número escrito ya es de un
  paciente.
- **Lo que hace el agente es real:** citas, cancelaciones, reagendas y altas de pacientes. El handoff pausa
  la **sesión de prueba**, no la conversación real del paciente. El aviso al equipo sale igual, con
  `[Prueba]` en el nombre y el motivo y `is_sandbox: true` en el payload.
- **Config sin guardar:** si la pantalla tiene cambios sin guardar en precios, funciones o instrucciones, se
  envían como `config_override`. La sesión los guarda, y las herramientas (`Get Feature Mode (*)`,
  `Resolve Patient By Phone (Create/Check)`, `Find Service`) los leen por `sandbox_session_id`.
- **Fuera del canal:** la prueba no pasa por el horario, la whitelist del modo de prueba, el debounce ni el
  lock, y no hay seguimiento.
- **Tablas:** `whatsapp_agent_sandbox_sessions` y `whatsapp_agent_sandbox_messages` (migración 207). La
  memoria del agente va a `whatsapp_agent_chat_memory` con `session_id = 'sandbox:<id>'`.
- **Permiso:** `WHATSAPP_AGENT_SANDBOX` (administración, gerencia y Super Admin).

## Órdenes de estudio (foto o PDF)

El clip del cuadro de mensaje adjunta hasta 6 archivos (JPG, PNG, WEBP o PDF, 10 MB cada uno). El mensaje va como
multipart a `POST …/message` y lo atiende **WhatsApp - Order Agent**, el mismo flujo que las órdenes por WhatsApp.

- **Ruteo** igual que en «Whats App»: al agente de órdenes si hay archivos o una orden en curso; con una orden en
  curso y solo texto decide el clasificador. Son copias de los nodos del canal (`Get Order Route Context`,
  `Classify Order Intent`, `Parse Order Intent`, `Route To Orders?`): si cambian allá, cambiarlos acá.
- **Funciona con las órdenes apagadas:** la prueba no mira `whatsapp_orders_enabled`, así se puede probar sin
  encenderlas para los pacientes.
- **Separada del teléfono real:** la orden en curso, la memoria y las herramientas usan la clave `sandbox:<sesión>`
  donde el canal usa el teléfono (`whatsapp_order_intakes.phone`). `whatsapp_order_contact_phone()` y
  `whatsapp_order_sender_id()` (migración 208) traducen esa clave a la persona. La derivación pausa solo la sesión.
- **Lo que crea es real:** orden, paciente y cita. El borrador de una derivación lleva `[Prueba]` en el motivo; una
  orden que el agente agenda no lleva ninguna marca. Los horarios salen de `whatsapp_orders_calendar_ids` (vacío =
  todos los calendarios activos de la sede), **no** del calendario del modo de prueba.
- **Archivos:** viajan como binario al sub-workflow (`binary_key` en `media_json`) y no se descargan de Kapso. El
  original queda en Drive con la orden; en el historial de la prueba solo se guarda nombre, tipo y tamaño.
- **Espera:** leer una orden puede tardar más que un proxy. Si la conexión se corta sin un `error_code`, la pantalla
  relee la conversación cada 5 s, hasta 3 minutos, en vez de ofrecer reenviar.

Orden de despliegue: migración 208 → **WhatsApp - Study Order Intake** → **WhatsApp - Order Agent** →
**WhatsApp Agent Sandbox** → frontend. Los dos primeros usan las funciones de la 208 también con mensajes reales y
al importar órdenes: sin la migración, esos flujos fallan.

## Despliegue (DEV y cada cliente)

1. Correr `database/scripts/207_20261221_whatsapp-agent-sandbox.sql` y `208_20261221_whatsapp-agent-sandbox-orders.sql`.
2. Crear **WhatsApp Agent Core** y **publicarlo/activarlo**: n8n 2.x no deja publicar un workflow que llama a un
   sub-workflow sin publicar.
3. Poner el id del Core en `Run Agent Core` de **Whats App** y de **WhatsApp Agent Sandbox**. En
   DEV el Core es `7MPl3f2ABBY7DswA` y el Sandbox `uxNFzefel822NCI0`.
4. Crear y activar **WhatsApp Agent Sandbox**, y subir el **Whats App** nuevo.
5. Desplegar el frontend. Sin el permiso `WHATSAPP_AGENT_SANDBOX`, el botón «Probar agente» no aparece.
6. En la pantalla, elegir el **servicio de los turnos** y, con el modo de prueba encendido, el **calendario de
   prueba**: sin ellos el agente no puede agendar.
7. Correr «Sync Github Repository» antes de cualquier despliegue que reimporte workflows.

**Importante:** un cliente que importe el **Whats App** nuevo sin crear el Core se queda sin agente: el
canal recibe el mensaje y toma la rama de error. Por eso el orden es Core → Whats App.

La respuesta de `POST /whatsapp-agent/sandbox/message` es síncrona y puede tardar lo que tarde el agente
(unos 60 s en el peor caso). El frontend espera hasta `REQUEST_TIMEOUT_MS.longRunning`. Si un proxy delante
de n8n corta antes, el mensaje igual se procesa, y la pantalla relee la conversación tras un timeout.
