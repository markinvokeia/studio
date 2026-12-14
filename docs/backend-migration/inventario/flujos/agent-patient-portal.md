<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Patient_Portal

- **id n8n:** `7KHaUg0f7OPlGs2jnU9GO` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Agent_Patient_Portal.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 6
- **actualizado en n8n:** 2026-04-09T21:19:48.000Z

## Notas del flujo

> # Patient Portal Agent\nCU-11, CU-12, CU-13: Autoservicio para pacientes externos

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **M** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 4 | Postgres Chat Memory | memoryPostgresChat |  | corta |

## Nodos sin conexión a una entrada (1)

Código muerto o desconectado: confirmar antes de migrar.

- API Request (httpRequest)
