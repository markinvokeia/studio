<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Calendar

- **id n8n:** `k9RyayH1kRjqQiH0` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Calendar.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 16
- **actualizado en n8n:** 2026-05-18T18:02:05.390Z

## Notas del flujo

> ## Calendar Agent
> ARREGLAR LIST APPOINTMENTS

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 1 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Calendar Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Create Event with Attendee | googleCalendarTool | Google Calendar | corta |
| 4 | Create Event | googleCalendarTool | Google Calendar | corta |
| 5 | Delete Event | googleCalendarTool | Google Calendar delete | corta |
| 6 | Update Event | googleCalendarTool | Google Calendar update | corta |
| 7 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 8 | Get Availability | toolWorkflow | herramienta IA → **Agent_Availability2** | corta |
| 9 | Get_Calendars | postgresTool |  | corta |
| 10 | Get Contacts | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 11 | Send Email | gmailTool | Gmail | corta |
| 12 | Get Events | toolWorkflow | herramienta IA → **Agent_Appointments** | corta |
| 13 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 14 | Success | set |  | corta |
| 15 | Try Again | set |  | corta |
