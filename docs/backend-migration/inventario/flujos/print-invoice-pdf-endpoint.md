<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Print Invoice PDF Endpoint

- **id n8n:** `U5Bt3ccE5qd97GUr` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Print Invoice PDF Endpoint.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 6
- **actualizado en n8n:** 2026-02-20T13:25:51.856Z

## Entradas (1)

### GET `/api/invoice/print`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/invoice/print | webhook | GET /api/invoice/print · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Set variable | set |  | corta |
| 3 | Build PDF | executeWorkflow | subflujo → **Print Invoice PDF** | corta |
| 4 | Success? | if | decisión | corta |
| 5 | OK: File | respondToWebhook | responde binary · HTTP 201 | corta |
| 6 | Error: Fail | respondToWebhook | responde json · HTTP 400 | corta |
