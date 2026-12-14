<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Create Bulk Notification

- **id n8n:** `tUcggOXhtXHWRwDO` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Create Bulk Notification.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 4
- **actualizado en n8n:** 2026-08-04T19:28:22.679Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Get users in channel | postgres | SQL: `SELECT u.id, u.name FROM public.users u` | corta |
| 3 | Insert Create Notification | postgres | SQL (escribe): `INSERT INTO public.notifications ( user_id, type, status, priority, appointment_id, session_id, patient_id, metadata, created_at, read_at` | corta |
| 4 | Send notification1 | executeWorkflow | subflujo → **Events** | corta |
