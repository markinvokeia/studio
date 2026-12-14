<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Note_Taking

- **id n8n:** `vmLxaDDviJlet1J6` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Note_Taking.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 11
- **actualizado en n8n:** 2026-12-01T13:22:57.053Z

## Notas del flujo

> ## Note Taking Agent

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 3 lee / 1 escribe · 0 code · flags: `SQL_INTERPOLADO` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Note Taking Agent | agent | agente/cadena LLM | **sigue** |
| 3 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 4 | Delete1 | postgresTool |  | corta |
| 5 | Query | postgresTool |  | corta |
| 6 | Insert | postgresTool |  | corta |
| 7 | Select | postgresTool |  | corta |
| 8 | Response1 | set |  | corta |
| 9 | Try Again | set |  | corta |

## Nodos sin conexión a una entrada (1)

Código muerto o desconectado: confirmar antes de migrar.

- Update1 (postgresTool)
