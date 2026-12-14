<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# PENDIENTE-Agent_Update_Users

- **id n8n:** `a6X8Zn626DZTT4RI` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/PENDIENTE-Agent_Update_Users.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 10
- **actualizado en n8n:** 2025-08-21T11:27:42.000Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 0 lee / 2 escribe · 0 code · flags: `VARIAS_ESCRITURAS` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | AI Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 4 | Get Contacts | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 5 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 6 | Create New User | toolWorkflow | herramienta IA → **Agent_New_User_Onboarding** | corta |
| 7 | Delete User | postgresTool |  | corta |
| 8 | Activate or Deactivate | postgresTool |  | corta |
| 9 | Success | set |  | corta |
| 10 | Try Again | set |  | corta |
