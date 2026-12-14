<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Clinic Session History

- **id n8n:** `Do0dkgO4t3Y2SniQ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Clinic Session History.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 20
- **actualizado en n8n:** 2025-10-03T20:46:32.000Z

## Notas del flujo

> # Clinic History Agent NO SE USA MAS ESTE
> # SE USA AHORA EL DE ODONTOGRAMA

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 3 lee / 0 escribe · 4 code · flags: `IA` `BUCLE`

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
| 8 | Process Session Data | code | JS 1126 chars | corta |
| 9 | No Operation, do nothing | noOp |  | corta |
| 10 | Insert Clinical Session | postgres | SQL: `` | corta |
| 11 | Check Treatments | if | decisión | corta |
| 12 | Check Attachments | if | decisión | corta |
| 13 | Code | code | JS 59 chars | corta |
| 14 | Prepare Final Response | code | JS 325 chars | corta |
| 15 | Code1 | code | JS 63 chars | corta |
| 16 | Loop Over Items | splitInBatches |  | corta |
| 17 | Loop Over Items1 | splitInBatches |  | corta |
| 18 | Insert Treatment | postgres | SQL: `` | corta |
| 19 | Insert Attachment | postgres | SQL: `` | corta |
