<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Video Registrar

- **id n8n:** `TQqlH1obhed1MsrG` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Video Registrar.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-28T00:40:26.406Z

## Entradas (1)

### POST `/help/videos/register`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /help/videos/register · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 1128 chars | corta |
| 3 | Publicar Video | postgres | SQL (escribe): `WITH allowed AS ( SELECT EXISTS (` | corta |
| 4 | Formatear Respuesta | code | JS 408 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP ={{ $json.status }} | corta |
