<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Importar Historia Clínica (Odontosys)

- **id n8n:** `oa5QObOTl8xQBxHU` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Importar Historia Clínica (Odontosys).json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 9
- **actualizado en n8n:** 2026-06-16T18:09:16.389Z

## Entradas (1)

### manual: Clic to Import Manually

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Clic to Import Manually | manualTrigger |  | corta |
| 2 | Get row(s) in historial | googleSheets | Google Sheets | corta |
| 3 | Get row(s) in grupo pacientes | googleSheets | Google Sheets | corta |
| 4 | Aggregate | aggregate |  | corta |
| 5 | Aggregate1 | aggregate |  | corta |
| 6 | Merge | merge |  | corta |
| 7 | Include doctor paciente | code | JS 395 chars | corta |
| 8 | Postgres: Upsert sesión clínica | postgres | SQL (escribe): `INSERT INTO sesiones_clinicas (paciente_id, doctor_id, fecha_sesion, procedimiento_realizado, plan_proxima_cita, external_id)` | **sigue** |
| 9 | Error | code | JS 20 chars | corta |
