<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Pagos Pacientes (Odontosys)

- **id n8n:** `5NSO2uYgDZN89eAb` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Import Pagos Pacientes (Odontosys).json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 11
- **actualizado en n8n:** 2026-07-14T19:42:17.382Z

## Entradas (1)

### manual: Clic to Import Manually

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Clic to Import Manually | manualTrigger |  | corta |
| 2 | Get Pagos de Pacientes | googleSheets | Google Sheets | corta |
| 3 | Get Tratamientos de Pacientes | googleSheets | Google Sheets | corta |
| 4 | Get Recibos de Tratamientos | googleSheets | Google Sheets | corta |
| 5 | Aggregate | aggregate |  | corta |
| 6 | Aggregate1 | aggregate |  | corta |
| 7 | Aggregate2 | aggregate |  | corta |
| 8 | Merge | merge |  | corta |
| 9 | Asignaciones | code | JS 2887 chars | corta |
| 10 | Insert Pago/Prepago | postgres | SQL (escribe): `WITH payment_method AS ( SELECT id FROM public.payment_methods` | **sigue** |
| 11 | Error | code | JS 20 chars | corta |
