<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Cashier

- **id n8n:** `SUEqrzGIJfn8AhAPkAodV` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Agent_Cashier.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 6
- **actualizado en n8n:** 2026-04-09T21:18:25.000Z

## Notas del flujo

> # Cashier Agent\nCU-08: Apertura/cierre de caja asistido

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
