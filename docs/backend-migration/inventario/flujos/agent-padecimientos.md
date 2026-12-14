<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Padecimientos

- **id n8n:** `9aRbyEW8Q3rZocsL` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Padecimientos.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 7
- **actualizado en n8n:** 2025-09-15T11:38:00.000Z

## Notas del flujo

> ## Este agente se va a encargar de la busqueda de padecimientos
> **Search** Buscara por nombre.

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Extract Filters | code | JS 927 chars | **sigue** |
| 3 | Get Padecimientos | postgres | SQL: `SELECT * FROM catalogo_padecimientos s` | **sigue** |
| 4 | Try Again | set |  | corta |
| 5 | Format Output | code | JS 200 chars | corta |
| 6 | Success | set |  | corta |
