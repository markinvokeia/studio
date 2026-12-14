<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Research

- **id n8n:** `CF0zYu8qtgmUgvHw` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Research.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 7
- **actualizado en n8n:** 2026-12-01T13:23:52.419Z

## Notas del flujo

> ## Research Agent

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Research Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Tavily1 | toolHttpRequest | HTTP POST → api.tavily.com | corta |
| 4 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 5 | Response | set |  | corta |
| 6 | Try Again | set |  | corta |
