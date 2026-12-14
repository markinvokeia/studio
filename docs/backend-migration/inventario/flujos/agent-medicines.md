<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Medicines

- **id n8n:** `KNai5oscusxi2vY1` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Medicines.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 7
- **actualizado en n8n:** 2025-09-15T11:40:42.000Z

## Notas del flujo

> ## Este agente se va a encargar de la busqueda de medicamentos
> **Search** Buscara por nombre comercial o generico.

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Extract Filters | code | JS 946 chars | **sigue** |
| 3 | Get Medicamentos | postgres | SQL: `SELECT * FROM catalogo_medicamentos s` | **sigue** |
| 4 | Try Again | set |  | corta |
| 5 | Format Output | code | JS 200 chars | corta |
| 6 | Success | set |  | corta |
