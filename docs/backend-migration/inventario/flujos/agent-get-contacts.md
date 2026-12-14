<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Get_Contacts

- **id n8n:** `mt0zVTIFirs2h6Td` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Get_Contacts.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 7
- **actualizado en n8n:** 2026-04-13T13:31:07.837Z

## Notas del flujo

> ## Este agente se va a encargar de la busqueda de usuarios
> **Search** Buscara por rol, por nombre, telefono, id de telegram, etc.

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Extract Filters | code | JS 1598 chars | **sigue** |
| 3 | Get User | postgres | SQL: `SELECT jsonb_build_object( 'id', u.id,` | **sigue** |
| 4 | Try Again | set |  | corta |
| 5 | Format Output | code | JS 245 chars | corta |
| 6 | Success | set |  | corta |
