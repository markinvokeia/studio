<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Catálogo Sync

- **id n8n:** `SzGpUNpXBR1kTjkG` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Catálogo Sync.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:27:29.283Z

## Entradas (1)

### POST `/help/catalog/sync`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /help/catalog/sync · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Armar Ítems | code | JS 2586 chars | corta |
| 3 | Publicar Catálogo | postgres | SQL (escribe): `WITH allowed AS ( SELECT EXISTS (` | corta |
| 4 | Formatear Respuesta | code | JS 420 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP ={{ $json.status }} | corta |
