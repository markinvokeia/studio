<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Odontogram Clinic Session

- **id n8n:** `ocjSePsK75uz0Yk9` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Odontogram Clinic Session.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 12
- **actualizado en n8n:** 2026-05-18T18:02:33.383Z

## Notas del flujo

> ## Clinic History Agent

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 1 lee / 0 escribe · 2 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Clinic Session Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Postgres Chat Memory1 | memoryPostgresChat |  | corta |
| 4 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 5 | tool_search_user | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 6 | Check if Completed | if | decisión | corta |
| 7 | Try Again | set |  | corta |
| 8 | Process Session Data | code | JS 893 chars | corta |
| 9 | No Operation, do nothing | noOp |  | corta |
| 10 | Insert Clinical Session | postgres | SQL: `` | corta |
| 11 | Prepare Final Response | code | JS 307 chars | corta |
