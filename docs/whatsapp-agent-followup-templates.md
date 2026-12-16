# Seguimiento del agente de WhatsApp con plantilla (más de 24 h)

El seguimiento es el único mensaje que manda el agente cuando el paciente deja de responder y quedó algo
pendiente (rama programada de «Whats App», cada 15 minutos, de 9 a 20). WhatsApp solo permite texto libre
hasta 24 h después del último mensaje del paciente; pasado ese plazo hay que usar una plantilla aprobada.

## Cómo decide

| Al momento de mandar | Qué sale |
|---|---|
| El paciente escribió hace menos de 24 h (margen de 10 min) | El texto libre de siempre (`Basic LLM Chain`) |
| Pasaron más de 24 h y hay plantilla | La plantilla, con sus datos completados |
| Pasaron más de 24 h y no hay plantilla | Nada: la conversación se cierra (como antes) |

- La espera (`whatsapp_followup_delay_hours`) no tiene tope. Sin plantilla configurada el flujo la sigue
  topando en 23 h, así que un cliente que no toca nada queda exactamente igual.
- Con 24 h o más la pantalla no deja guardar sin plantilla para pacientes registrados.
- **Pendientes viejas:** con la ventana cerrada solo se manda si el seguimiento venció hace menos de 24 h.
  Las anteriores (seguimiento apagado, fuera de horario) se cierran sin mensaje, para no mandar la
  plantilla de golpe a conversaciones de hace meses.

## Configuración

`system_configurations.whatsapp_followup_templates = {"registered": id | null, "unregistered": id | null}`
(ids de `communication_templates`). Se elige en Configuración de Negocio → Agente WhatsApp → Seguimiento.

- **registered**: para números de un paciente registrado (búsqueda por teléfono con la misma regla que el
  agente; si el número es de varios pacientes cuenta como no registrado).
- **unregistered**: sin datos del paciente. Si no se elige, se usa la de registrados cuando no usa el
  nombre; si lo usa, a esos números no se les manda nada (no es un error y no se avisa).

## Plantillas

Tipo nuevo en Plantillas de comunicación: **Seguimiento del agente** (`entity_type = 'whatsapp_followup'`).
También sirven las de tipo **Paciente**. Datos que se pueden inyectar:

| Dato | Ejemplo |
|---|---|
| `patient.first_name` | Ana |
| `patient.name` | Ana Gómez |
| `clinic.name` | Clínica X |
| `followup.topic` | la confirmación de tu turno del viernes |
| `followup.last_contact_date` | 12 de diciembre |

- `followup.topic` lo escribe el modelo a partir del historial: una frase corta, sin nombres, precios ni
  datos de salud (el mensaje puede verse en la pantalla bloqueada). Si falla o no queda claro: «tu consulta».
  Si Meta no aprueba una plantilla con este dato, se arma sin él: nombre, clínica, fecha y un texto fijo
  («seguimos con tu consulta»).
- No se pueden usar plantillas con **botones de respuesta rápida** (la respuesta llega como `button` y el
  agente solo procesa texto y audio) ni con encabezado con archivo o variables.
- Las variables del `variables_schema` tienen que coincidir con las de la plantilla en WhatsApp (por
  nombre `{{nombre}}` o por número `{{1}}`).
- Las plantillas de este tipo no se ofrecen en las reglas de alerta ni en los avisos de laboratorio: solo
  las completa el seguimiento.

Lo que se envía queda, ya completado, en la memoria del agente y en `whatsapp_conversation_messages`
(pestaña WhatsApp del paciente): cuando el paciente contesta, el agente sabe qué se le dijo.

## Si no se puede mandar

Notificación `whatsapp_followup_failed` al rol **administrador** (vía «Create Bulk Notification»), como
mucho una por motivo y plantilla cada 24 h. Motivos: `template_missing`, `template_not_found`,
`template_not_approved`, `template_unsupported`, `variables_mismatch`, `empty_variable`,
`templates_unavailable`, `send_rejected`. La conversación se cierra igual (un solo intento, como siempre).

## Nodos (rama del seguimiento de «Whats App»)

`Followup Enabled?` → `Get Followup Templates` → `Followup Templates Loaded?` → `Get Templates (YCloud) Followup`
(una vez por vuelta) → `Find Due Conversations` (devuelve `window_open` y `last_contact_ms`) → … →
`Followup Still Due?` → `Followup Window Open?`:

- **sí** → `Basic LLM Chain` (sin cambios).
- **no** → `Find Followup Patient` → `Prepare Followup Template` (elige y valida) → `Needs Followup Topic?`
  → `Followup Topic` → `Build Followup Template Message` → `Send Followup Template` →
  `Check Followup Template Response` → memoria / marca / historial. Los fallos van a
  `Notify Followup Failure?` → `Recent Followup Failure` → aviso.

## Despliegue

1. Migración `194_20261214_whatsapp-followup-templates.sql` (amplía los CHECK de
   `communication_templates.entity_type` y `notifications.type`; no toca datos).
2. Importar «Whats App».
3. Frontend.

Sin la clave `whatsapp_followup_templates` todo funciona como antes, así que el orden 2/3 no rompe nada;
la migración tiene que ir antes para que la plantilla de tipo nuevo y el aviso se puedan guardar.

**Prueba:** el «Probar agente» no corre el seguimiento. En DEV: modo de prueba con un número de la lista,
seguimiento encendido, plantilla elegida, y retrasar `last_message_at` de esa conversación de prueba.
