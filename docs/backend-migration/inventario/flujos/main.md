<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Main

- **id n8n:** `8CCCXtFPkWhb4sp0` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Main.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 81
- **actualizado en n8n:** 2026-05-08T17:44:30.533Z

## Notas del flujo

> # Main AI Agent

> ## Agents and workflows

> ## WhatsApp Image message

> ## Whatsapp Voice message

> ## Text Message

> ## Telegram Voice message

> ## Telegram Image message

> ## Security Verification
> **Register User** Ensure users are registered before let them use the tools
> **Log Access** Always log the access and register every interaction within the system.

> ## Outputs

> ## Gmail Message

> ## Inputs

> ## Log Access

> ## Evolution audio

## Entradas (0)

## Nodos sin conexión a una entrada (68)

Código muerto o desconectado: confirmar antes de migrar.

- Manager (agent)
- researchAgent (toolWorkflow)
- emailAgent (toolWorkflow)
- calendarAgent (toolWorkflow)
- notesAgent (toolWorkflow)
- reminderAgent (toolWorkflow)
- When chat message received (chatTrigger)
- Get Audio URL (whatsApp)
- Download Audio (httpRequest)
- Redirect Message Types1 (switch)
- Get Image URL (whatsApp)
- Download Image (httpRequest)
- Format Response (set)
- Image Explainer (chainLlm)
- Format Response3 (set)
- Switch (switch)
- Format Response1 (set)
- makeOutboundCall (toolWorkflow)
- Google Gemini Chat Model (lmChatGoogleGemini)
- WhatsApp Trigger (whatsAppTrigger)
- Send message (whatsApp)
- Transcribe a recording1 (googleGemini)
- Telegram Trigger (telegramTrigger)
- Get Audio (telegram)
- Change MimeType (code)
- Format Response2 (set)
- Format Response4 (set)
- Get Photo (telegram)
- Analyze image (googleGemini)
- Send a text message (telegram)
- Format Output for Telegram (code)
- Switch Is Registered (switch)
- Registered (if)
- User Onboarding (executeWorkflow)
- Log Access (postgres)
- Request (set)
- Postgres Chat Memory (memoryPostgresChat)
- getContactsTool (toolWorkflow)
- getServicesTool (toolWorkflow)
- usersAdminTool (toolWorkflow)
- Send a text message1 (telegram)
- Google Gemini Chat Model1 (lmChatGoogleGemini)
- Transcribe a recording (googleGemini)
- Format Output for WhatsApp (code)
- quoteBillingAndPaymentTool (toolWorkflow)
- Format Response5 (set)
- Gmail Trigger (gmailTrigger)
- Format Output for Web (code)
- Update Access (postgres)
- Attend While wait for response (executeWorkflow)
- No Operation, do nothing (noOp)
- anamnesisAgent (toolWorkflow)
- getPadecimientosTool (toolWorkflow)
- getMedicinesTool (toolWorkflow)
- getHorariosAtencionInformacionContacto (postgresTool)
- sendTextMessagesToUsers (toolWorkflow)
- clinicSessionAndNoteTakerAgent (toolWorkflow)
- Update Error Access (postgres)
- Edit Fields (set)
- Log Access1 (postgres)
- Get_User_Data_Workflow (executeWorkflow)
- Get_User_Data (executeWorkflow)
- api/chat/message (webhook)
- Send Message (httpRequest)
- Format output Evolution (code)
- Transcribe a recording2 (googleGemini)
- Convert to Binary (convertToFile)
- Format Response6 (set)
