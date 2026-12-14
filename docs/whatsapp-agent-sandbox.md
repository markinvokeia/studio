# Agente de WhatsApp: núcleo separado del canal y "Probar agente"

El agente de WhatsApp quedó separado del envío y la recepción por WhatsApp. Así se le puede escribir desde
la app (`/system/whatsapp-agent` → **Probar agente**) como si fuera un paciente, con el mismo agente que
atiende a los pacientes.

## Workflows

| Workflow | Qué hace |
| --- | --- |
| **WhatsApp Agent Core** (nuevo, sub-workflow) | El agente sin canal: config del agente → identidad → prompt (`Build Agent Context`) → agente con memoria y herramientas. Devuelve el texto crudo, el formato de WhatsApp, `pending` y las herramientas usadas. |
| **Whats App** (cambiado) | Solo el canal: webhook de YCloud, dedupe, audios, debounce, pausa, horario, lock, landing, envío, logs y seguimiento. En lugar del agente llama al Core (`Run Agent Core`). Los webhooks `agent-tools/*` siguen acá. |
| **WhatsApp Agent Sandbox** (nuevo) | Endpoints JWT de la prueba: `POST /whatsapp-agent/sandbox/sessions`, `POST …/message`, `GET …/session`, `POST …/resume`. Llama al Core con `channel=sandbox`. |

Entrada del Core (todo texto): `channel`, `session_key` (clave de la memoria: el teléfono en WhatsApp,
`sandbox:<sesión>` en la prueba), `phone`, `message_text`, `patient_id_override` (solo la prueba, para un
paciente sin celular), `config_override` (JSON con `whatsapp_agent_features` / `_hide_prices` /
`_instructions` que pisa lo guardado) y `sandbox_session_id`.

### Qué no cambia para WhatsApp

- El canal llama al Core con `session_key = teléfono`: la memoria de las conversaciones existentes se conserva.
- El texto que se envía, el marcador `<<PENDING>>`, el seguimiento, la pausa, el horario y los avisos al
  equipo funcionan igual. Si el agente falla o no responde, el canal toma la misma rama de error que antes.
- Los webhooks de las herramientas solo leen las tablas de la prueba cuando llega un `sandbox_session_id`.
  El canal nunca lo manda, así que **el canal no necesita la migración 193**.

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
- **Tablas:** `whatsapp_agent_sandbox_sessions` y `whatsapp_agent_sandbox_messages` (migración 193). La
  memoria del agente va a `whatsapp_agent_chat_memory` con `session_id = 'sandbox:<id>'`.
- **Permiso:** `WHATSAPP_AGENT_SANDBOX` (administración, gerencia y Super Admin).

## Despliegue (DEV y cada cliente)

1. Crear **WhatsApp Agent Core** en n8n y **publicarlo/activarlo**: n8n 2.x no deja guardar un workflow que
   llama a un sub-workflow sin publicar. En DEV el id es `7QnUJAyLTayFFd7F`; el Sandbox es `1fSHW02jAMQJZinD`.
2. En **Whats App** (`Run Agent Core`) y en **WhatsApp Agent Sandbox** (`Run Agent Core`), apuntar
   «Workflow» al Core recién creado. El id cambia en cada n8n. En el repo, el JSON lleva el id de DEV.
3. Importar el **Whats App** nuevo. Hasta este paso los clientes siguen con el workflow anterior, que no
   depende del Core.
4. Para la prueba: correr `database/scripts/193_20261214_whatsapp-agent-sandbox.sql`, crear y activar
   **WhatsApp Agent Sandbox**, y desplegar el frontend. Sin el permiso, el botón «Probar agente» no aparece.

**Importante:** un cliente que importe el **Whats App** nuevo sin crear el Core se queda sin agente: el
canal recibe el mensaje y toma la rama de error. Por eso el orden es Core → Whats App.

La respuesta de `POST /whatsapp-agent/sandbox/message` es síncrona y puede tardar lo que tarde el agente
(unos 60 s en el peor caso). El frontend espera hasta `REQUEST_TIMEOUT_MS.longRunning`. Si un proxy delante
de n8n corta antes, el mensaje igual se procesa, y la pantalla relee la conversación tras un timeout.
