<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# User Data

- **id n8n:** `1elMzewg3nra6t4uh1KVi` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/User Data.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 2
- **actualizado en n8n:** 2026-08-12T21:03:19.047Z

## Entradas (1)

### GET `/auth/me`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /auth/me | webhook | GET /auth/me · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Get user data | postgres | SQL: `SELECT u.id,` | corta |
