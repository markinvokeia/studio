<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Validate User Token

- **id n8n:** `AwVlGVOQEcJqJGqa` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Validate User Token.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 7
- **actualizado en n8n:** 2025-11-21T01:59:26.000Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Decode Token | jwt | JWT decode | corta |
| 3 | Token Valid? | if | decisión | corta |
| 4 | Lookup User | postgres | SQL: `SELECT u.id, u.email, p.platform_name` | **sigue** |
| 5 | Error: Invalid token | set |  | corta |
| 6 | OK: User returned | set |  | corta |
| 7 | Error: User not found | set |  | corta |
