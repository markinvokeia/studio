<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Citas_Workflow

- **id n8n:** `bRHlj9BmT7DiMyi8` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Citas_Workflow.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 18
- **actualizado en n8n:** 2025-08-12T21:24:16.000Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 4 lee / 1 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Intent Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Google Gemini Chat Model1 | lmChatGoogleGemini | modelo (por defecto) | corta |
| 4 | Get_Contacts | postgresTool |  | corta |
| 5 | Get_Services | postgresTool |  | corta |
| 6 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 7 | Get_Calendars | postgresTool |  | corta |
| 8 | Get_Events | googleCalendarTool | Google Calendar getAll | corta |
| 9 | Get_Availability | googleCalendarTool | Google Calendar calendar | corta |
| 10 | Filter_Events | toolCode |  | corta |
| 11 | Create_Event | googleCalendarTool | Google Calendar | corta |
| 12 | Update_Event | googleCalendarTool | Google Calendar update | corta |
| 13 | Delete_Event | googleCalendarTool | Google Calendar delete | corta |
| 14 | Register_Intent | postgresTool |  | corta |
| 15 | Send_Notification | gmailTool | Gmail | corta |
| 16 | Log_Finish | postgres | update en `access_logs` | corta |
| 17 | Edit Fields | set |  | corta |

## Nodos sin conexión a una entrada (1)

Código muerto o desconectado: confirmar antes de migrar.

- No Operation, do nothing2 (noOp)
