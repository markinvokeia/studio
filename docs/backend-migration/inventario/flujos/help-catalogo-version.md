<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Catálogo Versión

- **id n8n:** `CFktwryf9A2Se1Bs` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Catálogo Versión.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:27:51.541Z

## Entradas (1)

### GET `/help/catalog/version`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | GET /help/catalog/version · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer User ID | code | JS 299 chars | corta |
| 3 | Última Publicación | postgres | SQL: `SELECT catalog_version AS version, synced_at FROM public.help_catalog_syncs` | corta |
| 4 | Formatear Respuesta | code | JS 240 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
