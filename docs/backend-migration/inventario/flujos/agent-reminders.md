<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Reminders

- **id n8n:** `J5tTCUmff8vGAlwJ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Reminders.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 7
- **actualizado en n8n:** 2026-12-01T13:23:19.379Z

## Notas del flujo

> ## Reminders Agent

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Reminders Agent | agent | agente/cadena LLM | **sigue** |
| 3 | MCP Client | mcpClientTool |  | corta |
| 4 | OpenAI Chat Model2 | lmChatOpenAi | modelo gpt-6-luna | corta |
| 5 | Response1 | set |  | corta |
| 6 | Try Again | set |  | corta |
