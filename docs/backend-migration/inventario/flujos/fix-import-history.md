<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Fix Import History

- **id n8n:** `d0qUustWQvssfWN9` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Fix Import History.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 8
- **actualizado en n8n:** 2026-06-21T13:17:57.076Z

## Entradas (1)

### manual: When clicking ‘Execute workflow’

Complejidad **M** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When clicking ‘Execute workflow’ | manualTrigger |  | corta |
| 2 | Get row(s) in historial3 | googleSheets | Google Sheets | corta |
| 3 | Get row(s) in grupo pacientes | googleSheets | Google Sheets | corta |
| 4 | Aggregate3 | aggregate |  | corta |
| 5 | Aggregate4 | aggregate |  | corta |
| 6 | Merge1 | merge |  | corta |
| 7 | Include doctor paciente | code | JS 450 chars | corta |
| 8 | Update doctor ID | postgres | SQL: `UPDATE public.sesiones_clinicas sc SET doctor_id = u.id` | corta |
