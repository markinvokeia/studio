<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Check security

- **id n8n:** `djfPFma06yHSw21o` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Check security.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 8
- **actualizado en n8n:** 2025-12-23T15:45:50.000Z

## Entradas (1)

### subflujo: Authorization

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Authorization | executeWorkflowTrigger |  | corta |
| 2 | Decode Token | jwt | JWT decode | **sigue** |
| 3 | Token Valid? | if | decisión | corta |
| 4 | Error: Invalid token | set |  | corta |
| 5 | Check user permission | postgres | SQL: `SELECT * FROM v_user_permissions` | **sigue** |
| 6 | Has permission? | if | decisión | corta |
| 7 | Error: Not has permission | set |  | corta |
| 8 | OK: Success | set |  | corta |
