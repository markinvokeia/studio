<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_New_User_Onboarding

- **id n8n:** `s6ANusf96nLvxFSb` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_New_User_Onboarding.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 17
- **actualizado en n8n:** 2025-09-27T17:27:33.000Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 3 lee / 0 escribe · 1 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | AI Agent | agent | agente/cadena LLM | corta |
| 3 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 4 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 5 | getHorariosAtencionInformacionContacto | postgresTool |  | corta |
| 6 | getServicesTool | toolWorkflow | herramienta IA → **Agent_Services** | corta |
| 7 | Code1 | code | JS 507 chars | corta |
| 8 | If | if | decisión | corta |
| 9 | Verify Already Exists | executeWorkflow | subflujo → **Agent_Get_Contacts** | corta |
| 10 | Edit Fields2 | set |  | corta |
| 11 | If1 | if | decisión | corta |
| 12 | Create User | postgres | SQL: `` | **sigue** |
| 13 | Edit Fields3 | set |  | corta |
| 14 | Assign Patient Rol | postgres | SQL: `` | **sigue** |
| 15 | Edit Fields1 | set |  | corta |
| 16 | Send a message | gmail | Gmail | corta |
| 17 | Edit Fields | set |  | corta |
