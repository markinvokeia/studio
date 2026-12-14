<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Clinical Sessions

- **id n8n:** `TfaG7IfdhweL2BlQXG87Z` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Clinical Sessions.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 16
- **actualizado en n8n:** 2026-04-14T12:56:18.832Z

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **L** · SQL 3 lee / 2 escribe · 7 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Buscar Paciente (ID) | postgres | SQL: `SELECT id FROM users WHERE is_sales = true AND LOWER(name) = LOWER($1) LIMIT 1` | corta |
| 3 | ¿Paciente Encontrado? | if | decisión | corta |
| 4 | Buscar Doctor (ID) | postgres | SQL: `SELECT u.id FROM public.users u` | corta |
| 5 | Error: Paciente No Encontrado | code | JS 265 chars | corta |
| 6 | Doctor exists? | if | decisión | corta |
| 7 | ¿Sesión Existe? | postgres | SQL: `SELECT id FROM public.sesiones_clinicas WHERE paciente_id = $1::uuid AND fecha_sesion = $2::date` | corta |
| 8 | Error: Doctor No Encontrado | code | JS 263 chars | corta |
| 9 | Branch Update/Insert | if | decisión | corta |
| 10 | Preparar Actualización | code | JS 717 chars | corta |
| 11 | Preparar Inserción | code | JS 764 chars | corta |
| 12 | Actualizar Sesión | postgres | SQL (escribe): `UPDATE sesiones_clinicas SET doctor_id             = CASE WHEN $2 <> '' THEN $2::uuid ELSE doctor_id END,` | **sigue** |
| 13 | Insertar Sesión | postgres | SQL (escribe): `INSERT INTO sesiones_clinicas ( paciente_id, doctor_id, fecha_sesion, diagnostico, procedimiento_realizado, notas_clinicas, plan_proxima_cita, fecha_proxima_cit` | **sigue** |
| 14 | Marcar Actualizado | code | JS 237 chars | corta |
| 15 | Marcar Error DB | code | JS 319 chars | corta |
| 16 | Marcar Insertado | code | JS 234 chars | corta |
