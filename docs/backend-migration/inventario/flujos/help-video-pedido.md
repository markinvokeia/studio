<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Video Pedido

- **id n8n:** `R48QtkdZCttzmkLp` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Video Pedido.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T22:40:38.080Z

## Entradas (1)

### POST `/help/videos/request`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /help/videos/request · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 706 chars | corta |
| 3 | Encolar Pedido | postgres | SQL (escribe): `WITH existing AS ( SELECT id, status FROM public.help_video_requests` | corta |
| 4 | Formatear Respuesta | code | JS 336 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP ={{ $json.status }} | corta |
