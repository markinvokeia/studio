<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Videos

- **id n8n:** `XzhCu5rOwIC2mLp3` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Videos.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-28T14:11:08.000Z

## Entradas (1)

### GET `/help/videos`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | GET /help/videos · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer User ID | code | JS 403 chars | corta |
| 3 | Leer Videos | postgres | SQL: `SELECT COALESCE(jsonb_agg(jsonb_build_object('useCaseId', use_case_id, 'url', url, 'title', title, 'durationSeconds', duration_seconds, 'locale', locale) ORDER ` | corta |
| 4 | Formatear Respuesta | code | JS 229 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
