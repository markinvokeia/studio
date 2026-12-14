<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Print Payment PDF Endpoint

- **id n8n:** `V7kDiV49GtgeyHuU` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Print Payment PDF Endpoint.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 5
- **actualizado en n8n:** 2026-02-19T20:42:08.344Z

## Entradas (1)

### GET `/api/payment/print`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/payment/print | webhook | GET /api/payment/print · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Build PDF | executeWorkflow | subflujo → **Print Payment PDF** | corta |
| 3 | Success? | if | decisión | corta |
| 4 | OK: File | respondToWebhook | responde binary · HTTP 201 | corta |
| 5 | Error: Fail | respondToWebhook | responde json · HTTP 400 | corta |
