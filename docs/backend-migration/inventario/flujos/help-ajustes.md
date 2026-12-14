<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Ajustes

- **id n8n:** `8Y83Z99Adf5wVWPC` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Ajustes.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:29:48.000Z

## Entradas (1)

### GET `/help/settings`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | GET /help/settings · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer User ID | code | JS 299 chars | corta |
| 3 | Leer Ajustes | postgres | SQL: `SELECT (SELECT value FROM public.system_configurations WHERE key = 'help_mascot_visible' LIMIT 1) AS mascot_visible;` | corta |
| 4 | Formatear Respuesta | code | JS 413 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
