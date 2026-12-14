<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Waiting_Attendant

- **id n8n:** `pzp50gcnc9phl0Wi` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Waiting_Attendant.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 30
- **actualizado en n8n:** 2026-08-17T15:05:51.616Z

## Notas del flujo

> ## Este agente debe dar atencion al cliente mientras en background se ejecuta otra cosa 
> **Enviará mensajes con eel contexto de la operacion** explicando al usuario que esta en curso.
> Se va a detener una vez que el padre lo mande a detener o pase un timeout.

## Entradas (1)

### subflujo: Start

Complejidad **L** · SQL 4 lee / 0 escribe · 1 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Start | executeWorkflowTrigger |  | corta |
| 2 | Wait1 | wait |  | corta |
| 3 | Get_Access_Log | postgres | select en `access_logs` | corta |
| 4 | If | if | decisión | corta |
| 5 | If1 | if | decisión | corta |
| 6 | No Operation, do nothing | noOp |  | corta |
| 7 | Typing | telegram | Telegram sendChatAction | corta |
| 8 | Basic LLM Chain | chainLlm | agente/cadena LLM | corta |
| 9 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-5.6-luna | corta |
| 10 | Code1 | code | JS 660 chars | corta |
| 11 | Wait2 | wait |  | corta |
| 12 | Get_Access_Log3 | postgres | select en `access_logs` | corta |
| 13 | If7 | if | decisión | corta |
| 14 | Switch Is Registered | switch | decisión | corta |
| 15 | Send a text message1 | telegram | Telegram | corta |
| 16 | Send message | whatsApp | WhatsApp Cloud send | corta |
| 17 | Respond to Webhook | respondToWebhook | responde text · HTTP 200 | corta |
| 18 | Wait | wait |  | corta |
| 19 | Get_Access_Log1 | postgres | select en `access_logs` | corta |
| 20 | If2 | if | decisión | corta |
| 21 | If5 | if | decisión | corta |
| 22 | Typing1 | telegram | Telegram sendChatAction | corta |
| 23 | Wait 10s | wait |  | corta |
| 24 | Get_Access_Log2 | postgres | select en `access_logs` | corta |
| 25 | If3 | if | decisión | corta |
| 26 | If6 | if | decisión | corta |
| 27 | Typing2 | telegram | Telegram sendChatAction | corta |
| 28 | Wait 10s1 | wait |  | corta |
| 29 | If4 | if | decisión | corta |
