<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_SendCommunication_To_Users

- **id n8n:** `CxDbi4r6BKLj7xbH` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_SendCommunication_To_Users.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 17
- **actualizado en n8n:** 2025-11-17T12:53:20.000Z

## Notas del flujo

> ## Este agente se va a encargar de enviar mensajes a un usuario usando un canal especifico

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 0 lee / 0 escribe · 3 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Send Communication Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Postgres Chat Memory1 | memoryPostgresChat |  | corta |
| 4 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 5 | GetContactsTool | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 6 | Check if Completed | if | decisión | corta |
| 7 | Try Again1 | set |  | corta |
| 8 | Procesar Datos | code | JS 1815 chars | **sigue** |
| 9 | No Operation, do nothing1 | noOp |  | corta |
| 10 | Switch | switch | decisión | corta |
| 11 | Format Output for WhatsApp | code | JS 489 chars | corta |
| 12 | Format Output for Telegram | code | JS 776 chars | corta |
| 13 | Send message | whatsApp | WhatsApp Cloud send | corta |
| 14 | Send a text message | telegram | Telegram | **sigue** |
| 15 | Success | set |  | corta |
| 16 | Send a text message1 | telegram | Telegram | corta |
