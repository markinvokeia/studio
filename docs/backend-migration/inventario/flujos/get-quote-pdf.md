<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Get Quote PDF

- **id n8n:** `idLNP7RrcI5QHPvT` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Get Quote PDF.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 6
- **actualizado en n8n:** 2026-04-08T14:33:15.772Z

## Entradas (1)

### GET `/api/quote/print`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/quote/print | webhook | GET /api/quote/print · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Set variable | set |  | corta |
| 3 | Build PDF | executeWorkflow | subflujo → **Print Quote PDF** | corta |
| 4 | Success? | if | decisión | corta |
| 5 | OK: File | respondToWebhook | responde binary · HTTP 201 | corta |
| 6 | Error: Fail | respondToWebhook | responde json · HTTP 400 | corta |
