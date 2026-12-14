<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Dashboard

- **id n8n:** `bNUjo_PfvKaO1K4zGJgs6` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Agent_Dashboard.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 5
- **actualizado en n8n:** 2026-04-09T21:18:45.000Z

## Notas del flujo

> # Dashboard Agent\nCU-06: Briefing matutino | CU-15: Dashboard conversacional

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |

## Nodos sin conexión a una entrada (1)

Código muerto o desconectado: confirmar antes de migrar.

- API Request (httpRequest)
