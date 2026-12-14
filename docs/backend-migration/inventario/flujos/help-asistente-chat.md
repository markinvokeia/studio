<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Asistente Chat

- **id n8n:** `tibFTdxdG6fuELvm` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Asistente Chat.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 11
- **actualizado en n8n:** 2026-10-27T22:51:20.882Z

## Entradas (1)

### POST `/help/assistant/chat`

Complejidad **L** · SQL 2 lee / 1 escribe · 4 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /help/assistant/chat · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Preparar Consulta | code | JS 1779 chars | corta |
| 3 | Buscar en Catálogo | postgres | SQL: `SELECT id, kind, screen_id, route, title, body, data, CASE WHEN $1 = '' THEN 0 ELSE ts_rank(search, to_tsquery('spanish', $1)) END AS rank` | corta |
| 4 | Lista Cerrada | postgres | SQL: `SELECT (SELECT COALESCE(jsonb_agg(DISTINCT route), '[]'::jsonb)` | corta |
| 5 | Armar Prompt | code | JS 1816 chars | corta |
| 6 | Asistente | agent | agente/cadena LLM | corta |
| 7 | OpenAI | lmChatOpenAi | modelo gpt-6-luna | corta |
| 8 | Validar Respuesta | code | JS 3396 chars | corta |
| 9 | Registrar Pregunta | postgres | SQL (escribe): `WITH q AS ( INSERT INTO public.help_questions` | corta |
| 10 | Formatear Respuesta | code | JS 223 chars | corta |
| 11 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
