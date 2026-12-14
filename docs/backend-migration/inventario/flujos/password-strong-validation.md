<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Password strong validation

- **id n8n:** `QIJyS1yBaGrh1odm` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Password strong validation.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 4
- **actualizado en n8n:** 2025-11-18T12:34:41.000Z

## Notas del flujo

> ## Use for password strong validation

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 0 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Sanitize password | set |  | corta |
| 3 | Validate Password | code | JS 704 chars | corta |
