<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Invoke IA · Asistente del sitio web

- **id n8n:** `rZRngcjIFVPbCxvb` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Invoke IA · Asistente del sitio web.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 21
- **actualizado en n8n:** 2026-10-22T20:30:51.719Z

## Notas del flujo

> ## Formulario de contacto del sitio
> Recibe el POST de **Contacto.dc.html** (`name`, `company`, `email`, `phone`, `message`, `lang`, `page`, `website` = campo trampa, `elapsedMs`) y envía el mensaje a **mark@invokeia.com, luis@invokeia.com** con *Responder a* = el visitante.
> 
> **Antes de activar:** elegir la credencial de Gmail (Google Workspace de invokeia.com) en **Enviar email**. Si prefieres SMTP, reemplaza ese nodo por *Send Email* con los mismos campos.
> 
> Generado con `python3 n8n/build_contacto.py`.

> ## Asistente del sitio Invoke IA
> El chat del sitio envía un POST con `chatInput`, `sessionId`, `lang` y `page`. El agente responde con texto y enlaces en formato `[texto](destino)`; **Validar respuesta** descarta destinos que no estén en el mapa del sitio y convierte `<<AGENDAR>>` en `actions: ["agendar"]`, que el sitio usa para abrir la agenda.
> 
> Destinos válidos: `Pagina.dc.html#seccion` · `video:ID` · `video:ID@Pagina.dc.html` · `accion:agendar`.
> 
> **No editar los prompts aquí**: se generan desde `n8n/conocimiento/*.md` y `n8n/mapa_sitio.json` con `python3 n8n/build_workflow.py`.

> ### Antes de activar
> 1. Elegir la credencial de OpenAI en **Modelo principal** y **Modelo experto**.
> 2. Desactivar el flujo anterior que usa el mismo webhook.
> 3. Activar este flujo.

## Entradas (2)

### POST `/9a601bd6-bb91-4cab-b8d4-aecb7c0feb30`

Complejidad **M** · SQL 0 lee / 0 escribe · 1 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook formulario | webhook | POST /9a601bd6-bb91-4cab-b8d4-aecb7c0feb30 · auth=none · respuesta=responseNode | corta |
| 2 | Validar y preparar | code | JS 3375 chars | corta |
| 3 | ¿Enviar? | if | decisión | corta |
| 4 | Enviar email | gmail | Gmail | **sigue** |
| 5 | Responder datos inválidos o spam | respondToWebhook | responde json · HTTP ={{ $json.status === 'spam' ? 200 : 400 }} | corta |
| 6 | Responder OK | respondToWebhook | responde json · HTTP 200 | corta |
| 7 | Responder error de envío | respondToWebhook | responde json · HTTP 502 | corta |

### POST `/c77d28c6-cbf5-40a8-ad3c-63a391452acc`

Complejidad **L** · SQL 0 lee / 0 escribe · 2 code · flags: `SIN_AUTH` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook chat web | webhook | POST /c77d28c6-cbf5-40a8-ad3c-63a391452acc · auth=none · respuesta=responseNode | corta |
| 2 | Normalizar entrada | code | JS 1252 chars | corta |
| 3 | Agente Invoke IA | agent | agente/cadena LLM | **sigue** |
| 4 | Modelo principal | lmChatOpenAi | modelo gpt-6-luna | corta |
| 5 | Memoria por sesión | memoryBufferWindow |  | corta |
| 6 | conocimiento_invoke_ia | toolCode |  | corta |
| 7 | mapa_del_sitio | toolCode |  | corta |
| 8 | experto_plataforma | agentTool |  | corta |
| 9 | Validar respuesta | code | JS 25251 chars | corta |
| 10 | Modelo experto | lmChatOpenAi | modelo gpt-6-luna | corta |
| 11 | Responder al chat | respondToWebhook | responde json · HTTP 200 | corta |
