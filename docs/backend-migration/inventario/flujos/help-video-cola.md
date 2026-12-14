<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Video Cola

- **id n8n:** `xd07kwN5y52QkxVr` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Video Cola.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:30:38.969Z

## Entradas (1)

### POST `/help/videos/queue`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /help/videos/queue · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 379 chars | corta |
| 3 | Tomar Pedidos | postgres | SQL: `WITH allowed AS ( SELECT EXISTS (` | corta |
| 4 | Formatear Respuesta | code | JS 181 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
