<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# AI — Enhance Text

- **id n8n:** `4lWCBnPud6pq1ilA` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/AI — Enhance Text.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 6
- **actualizado en n8n:** 2026-05-14T19:09:23.231Z

## Notas del flujo

> ## AI — Enhance Text
> 
> **POST** `/webhook/ai/enhance-text`
> 
> Mejora ortografía, gramática, sintaxis y puntuación del texto recibido.
> Detecta intenciones clave y devuelve acciones junto al texto corregido.
> 
> **Credencial requerida:**
> `Google Gemini` — tipo *Google PaLM API* (usa tu `GOOGLE_GENAI_API_KEY`)
> 
> **Request body:** `{ "text": "texto a mejorar" }`
> 

## Entradas (1)

### POST `/ai/enhance-text`

Complejidad **M** · SQL 0 lee / 0 escribe · 1 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /ai/enhance-text · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | AI Agent | agent | agente/cadena LLM | corta |
| 3 | Gemini 3.1 Flash | lmChatGoogleGemini | modelo models/gemini-3-flash-preview | corta |
| 4 | Format Response | code | JS 804 chars | corta |
| 5 | Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |
