<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Asistente Feedback

- **id n8n:** `u2iIjx2GzEC9SElh` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Asistente Feedback.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:27:07.558Z

## Entradas (1)

### POST `/help/assistant/feedback`

Complejidad **S** · SQL 0 lee / 1 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /help/assistant/feedback · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 704 chars | corta |
| 3 | Guardar Feedback | postgres | SQL (escribe): `UPDATE public.help_questions SET rating            = $2::smallint,` | corta |
| 4 | Formatear Respuesta | code | JS 197 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
