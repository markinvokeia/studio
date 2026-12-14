<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Get or Create Drive Folder

- **id n8n:** `MjPOTtiO5K8vPOEO` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Get or Create Drive Folder.json`
- **módulo:** Correo, documentos y eventos (ola 7) · **nodos:** 6
- **actualizado en n8n:** 2025-12-05T19:59:39.000Z

## Entradas (1)

### subflujo: Get or Create drive folder

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Get or Create drive folder | executeWorkflowTrigger |  | corta |
| 2 | Select drive folder | postgres | SQL: `SELECT drive_folder_id FROM public.users WHERE id = $1 LIMIT 1;` | corta |
| 3 | Folder exists? | if | decisión | corta |
| 4 | Create drive folder | googleDrive | Google Drive folder | corta |
| 5 | Update drive folder | postgres | SQL (escribe): `UPDATE public.users SET drive_folder_id = $1` | corta |
| 6 | Edit Fields | set |  | corta |
