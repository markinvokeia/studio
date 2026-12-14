<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Importar facturas proveedores

- **id n8n:** `u8sjn8MrdYT9zZp6` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Importar facturas proveedores.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 6
- **actualizado en n8n:** 2026-07-15T12:58:02.467Z

## Entradas (1)

### manual: When clicking ‘Execute workflow’

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When clicking ‘Execute workflow’ | manualTrigger |  | corta |
| 2 | Get row(s) in Facturas de proveedores sheet1 | googleSheets | Google Sheets | corta |
| 3 | Get row(s) in pagos de proveedores sheet2 | googleSheets | Google Sheets | corta |

## Nodos sin conexión a una entrada (3)

Código muerto o desconectado: confirmar antes de migrar.

- Get row(s) in Facturas de proveedores sheet (googleSheets)
- Postgres: Upsert factura proveedor1 (postgres)
- Code in JavaScript (code)
