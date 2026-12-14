<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Attachements CRUD

- **id n8n:** `TTwyLGp8Gg9qDKdn` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Attachements CRUD.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 10
- **actualizado en n8n:** 2026-02-05T12:42:37.897Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 3 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Switch | switch | decisión | corta |
| 3 | Upload file1 | googleDrive | Google Drive | **sigue** |
| 4 | Select attachment | postgres | SQL: `SELECT * FROM public.attachments WHERE source_name = $1` | **sigue** |
| 5 | Select attachment1 | postgres | SQL: `SELECT * FROM public.attachments WHERE id = $1` | **sigue** |
| 6 | OK: Success | set |  | corta |
| 7 | Error: Not success | set |  | corta |
| 8 | Insert image1 | postgres | SQL: `` | **sigue** |
| 9 | Delete a file | googleDrive | Google Drive deleteFile | **sigue** |
| 10 | Delete table or rows | postgres | deleteTable en `attachments` | **sigue** |
