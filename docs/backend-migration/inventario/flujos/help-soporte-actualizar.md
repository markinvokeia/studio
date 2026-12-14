<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Soporte Actualizar

- **id n8n:** `WCsu7rR2nBm5xnkp` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Soporte Actualizar.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:30:17.679Z

## Entradas (1)

### POST `/help/support/update`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /help/support/update · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 921 chars | corta |
| 3 | Actualizar | postgres | SQL (escribe): `WITH allowed AS ( SELECT EXISTS (` | corta |
| 4 | Formatear Respuesta | code | JS 356 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP ={{ $json.status }} | corta |
