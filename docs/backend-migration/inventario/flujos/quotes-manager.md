<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Quotes Manager

- **id n8n:** `hsUSuUUPwjjo9b2E` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Quotes Manager.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 16
- **actualizado en n8n:** 2025-09-27T17:29:44.000Z

## Notas del flujo

> ## Quote, Confirmation, Execution, Billing and Payments Agent

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **XL** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Quote Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 4 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 5 | Get Contacts | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 6 | Get Services | toolWorkflow | herramienta IA → **Agent_Services** | corta |
| 7 | Create Quote | toolWorkflow | herramienta IA → **Quote Creation** | corta |
| 8 | Quote Confirmation | toolWorkflow | herramienta IA → **Quote Confirmation or Rejection** | corta |
| 9 | Schedule or Complete Order Service | toolWorkflow | herramienta IA → **Schedule or Complete Order Service** | corta |
| 10 | List Quotes | toolWorkflow | herramienta IA → **Quotes Search** | corta |
| 11 | Billing and Invoice Creation | toolWorkflow | herramienta IA → **Billing** | corta |
| 12 | Payment Creation | toolWorkflow | herramienta IA → **Payment** | corta |
| 13 | Success | set |  | corta |
| 14 | No Operation, do nothing | noOp |  | corta |

## Nodos sin conexión a una entrada (1)

Código muerto o desconectado: confirmar antes de migrar.

- Try Again (set)
