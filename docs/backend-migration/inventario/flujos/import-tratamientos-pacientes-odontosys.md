<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Tratamientos Pacientes (Odontosys)

- **id n8n:** `r3mTzLBE1aa72ppa` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Import Tratamientos Pacientes (Odontosys).json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 6
- **actualizado en n8n:** 2026-08-06T20:39:28.432Z

## Entradas (1)

### manual: Clic to Import Manually

Complejidad **M** · SQL 0 lee / 2 escribe · 1 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Clic to Import Manually | manualTrigger |  | corta |
| 2 | Get row(s) in tratamientos y presupuestos sheet | googleSheets | Google Sheets | corta |
| 3 | Upsert Quotes With Lines | postgres | SQL (escribe): `WITH new_quote AS ( INSERT INTO public.quotes (` | **sigue** |
| 4 | ¿Es Estado 1? | if | decisión | corta |
| 5 | Error | code | JS 20 chars | corta |
| 6 | Confirm Quote + Order + Invoice (booked) | postgres | SQL (escribe): `WITH confirmed_quote AS ( UPDATE public.quotes` | **sigue** |
