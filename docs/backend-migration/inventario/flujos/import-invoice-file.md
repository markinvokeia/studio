<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import invoice file

- **id n8n:** `8hr4TBhcUI1OcCFA` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import invoice file.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 22
- **actualizado en n8n:** 2026-03-20T19:31:41.947Z

## Entradas (1)

### POST `/api/invoice/import`

Complejidad **L** · SQL 3 lee / 2 escribe · 3 code · flags: `VARIAS_ESCRITURAS` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/invoice/import | webhook | POST /api/invoice/import · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extract info | executeWorkflow | subflujo → **Extract invoice info** | corta |
| 3 | Has info? | if | decisión | corta |
| 4 | Lookup provider | postgres | SQL: `WITH input_data AS ( SELECT` | corta |
| 5 | Error: Can´t import invoice | respondToWebhook | responde json · HTTP 400 | corta |
| 6 | Found provider? | if | decisión | corta |
| 7 | Set provider ID | set |  | corta |
| 8 | Create Provider | postgres | SQL (escribe): `INSERT INTO public.users ( name,` | corta |
| 9 | Set Services | set |  | corta |
| 10 | Split Out | splitOut |  | corta |
| 11 | Loop Over Services | splitInBatches |  | corta |
| 12 | Prepare data | code | JS 603 chars | corta |
| 13 | Lookup Services | postgres | SQL: `SELECT id,` | corta |
| 14 | Create invoice with all shits | executeWorkflow | subflujo → **Create imported invoice** | corta |
| 15 | Service found? | if | decisión | corta |
| 16 | Invoice created? | if | decisión | corta |
| 17 | Add line data | code | JS 97 chars | corta |
| 18 | Create Service | postgres | SQL (escribe): `INSERT INTO public.service_catalog ( name,` | corta |
| 19 | OK: Invoice created | respondToWebhook | responde json · HTTP 200 | corta |
| 20 | Error: Can´t create invoice | respondToWebhook | responde json · HTTP 400 | corta |
| 21 | Insert Provider Service | postgres | SQL: `` | corta |
| 22 | Format output | code | JS 77 chars | corta |
