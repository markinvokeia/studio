<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Voz - Interpretar

- **id n8n:** `7yTmcJ03YYw3RL6J` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Voz - Interpretar.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 6
- **actualizado en n8n:** 2026-12-01T13:29:07.760Z

## Entradas (1)

### POST `/voice/interpret`

Complejidad **L** · SQL 0 lee / 0 escribe · 2 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /voice/interpret · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Preparar Consulta | code | JS 39623 chars | corta |
| 3 | Interpretar | agent | agente/cadena LLM | corta |
| 4 | OpenAI | lmChatOpenAi | modelo gpt-6-luna | corta |
| 5 | Validar Respuesta | code | JS 21310 chars | corta |
| 6 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
