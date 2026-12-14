<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Payment_Registration

- **id n8n:** `KG-DoViMgOD_7ynejTUjo` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Agent_Payment_Registration.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 6
- **actualizado en n8n:** 2026-04-09T21:20:03.000Z

## Notas del flujo

> # Payment Registration Agent\nCU-04: Registrar pago desde chat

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
