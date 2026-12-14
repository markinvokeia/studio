<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Appointments

- **id n8n:** `jzOcMYG70GZdYKsusV2t_` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Appointments.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 10
- **actualizado en n8n:** 2026-04-14T12:04:14.256Z

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **M** · SQL 2 lee / 1 escribe · 5 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Buscar Paciente | postgres | SQL: `SELECT id FROM users WHERE is_sales = true AND LOWER(name) = LOWER($1) LIMIT 1` | **sigue** |
| 3 | Buscar Doctor | postgres | SQL: `SELECT u.id FROM public.users u` | **sigue** |
| 4 | Marcar Error | code | JS 316 chars | corta |
| 5 | ¿Existen IDs? | if | decisión | corta |
| 6 | Preparar Cita | code | JS 786 chars | corta |
| 7 | Error: IDs no encontrados | code | JS 492 chars | corta |
| 8 | Insertar Cita | postgres | SQL (escribe): `INSERT INTO public.appointments ( patient_id,` | **sigue** |
| 9 | Marcar Éxito | code | JS 426 chars | corta |
| 10 | Marcar Error1 | code | JS 307 chars | corta |
