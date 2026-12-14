<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Sync Github Repository

- **id n8n:** `sOXShWivQpLSUc3I` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Sync Github Repository.json`
- **módulo:** Integraciones externas (API _external, WhatsApp) (ola 10) · **nodos:** 20
- **actualizado en n8n:** 2026-10-01T10:20:08.344Z

## Notas del flujo

> ## 1. Setup
> Trigger diario + config del repo (owner, name, path, branch).

> ## 2. Leer estado actual (en paralelo)
> Workflows de n8n + último commit/tree del repo en GitHub. Se combinan en Merge Setup solo como barrera de sincronización.

> ## 3. Construir árbol deseado
> Calcula el sha1 de blob de Git para cada workflow (sin depender del módulo crypto) y lo compara contra el sha existente en GitHub. Solo entran al tree los archivos creados/actualizados/borrados de verdad — si no hay ninguno, se salta el commit.

> ## 4. Commit atómico
> Solo si el tree cambió: 1 commit con TODOS los cambios (crear/actualizar/borrar/renombrar) + mover el branch.

> ## 5. Resumen
> Creados / borrados / existentes y si hubo commit.

## Entradas (1)

### cron: Sync Everyday @ 6:00 AM

Complejidad **M** · SQL 0 lee / 0 escribe · 4 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Sync Everyday @ 6:00 AM | scheduleTrigger | cron [{"triggerAtHour":4}] | corta |
| 2 | Set Variables | set |  | corta |
| 3 | Get All Workflows | n8n |  | corta |
| 4 | Get Latest Commit Ref | httpRequest | HTTP GET → api.github.com | reintenta |
| 5 | Merge Setup | merge |  | corta |
| 6 | Get Base Commit | httpRequest | HTTP GET → api.github.com | reintenta |
| 7 | Build Desired Tree | code | JS 3041 chars | corta |
| 8 | Get Existing Tree | httpRequest | HTTP GET → api.github.com | reintenta |
| 9 | Has Changes? | if | decisión | corta |
| 10 | Create Tree | httpRequest | HTTP POST → api.github.com | reintenta |
| 11 | Mark No Changes | code | JS 40 chars | corta |
| 12 | Create Commit | httpRequest | HTTP POST → api.github.com | reintenta |
| 13 | Execution Summary | code | JS 387 chars | corta |
| 14 | Update Ref | httpRequest | HTTP PATCH → api.github.com | reintenta |
| 15 | Mark Committed | code | JS 106 chars | corta |
