<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Gmail

- **id n8n:** `k2BwOHxfezOvY81m` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Gmail.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 15
- **actualizado en n8n:** 2025-11-14T19:32:31.000Z

## Notas del flujo

> ## Gmail Agent

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Email Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Mark Unread | gmailTool | Gmail markAsUnread | corta |
| 4 | Label Emails | gmailTool | Gmail addLabels | corta |
| 5 | Get Labels | gmailTool | Gmail label | corta |
| 6 | Email Reply | gmailTool | Gmail reply | corta |
| 7 | Create Draft | gmailTool | Gmail draft | corta |
| 8 | Get Emails | gmailTool | Gmail getAll | corta |
| 9 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 10 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 11 | Send Email | toolWorkflow | herramienta IA → **Send Email** | corta |
| 12 | Success | set |  | corta |
| 13 | Try Again | set |  | corta |

## Nodos sin conexión a una entrada (1)

Código muerto o desconectado: confirmar antes de migrar.

- Send Email 2 (gmailTool)
