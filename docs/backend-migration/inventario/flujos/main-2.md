<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Main 2

- **id n8n:** `jFPpyzcctglzWbG1lsCJ3` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Main 2.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 94
- **actualizado en n8n:** 2026-12-01T13:26:33.793Z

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

> ## Nuevos Agentes (Diseño v2)
> 
> - appointmentsAgent (CU-01, CU-03, CU-05)
> - financialQueryAgent (CU-02)
> - paymentRegistrationTool (CU-04)
> - cashierAgent (CU-08)
> - dashboardAgent (CU-06, CU-15)
> - patientPortalAgent (CU-11, CU-12, CU-13)
> - invokeIAHelpTool (Ayuda del frontend)

> ## Chat Web Audio Pipeline
> Detecta audio enviado desde el chat widget,
> transcribe con Gemini y envía al Request.

## Entradas (5)

### chat: When chat message received

Complejidad **XL** · SQL 3 lee / 2 escribe · 7 code · flags: `VARIAS_ESCRITURAS` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When chat message received | chatTrigger |  | corta |
| 2 | Redirect Message Types1 | switch | decisión | corta |
| 3 | Get Image URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 4 | Get Audio URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 5 | Format Response3 | set |  | corta |
| 6 | Rename Binary Key | code | JS 250 chars | corta |
| 7 | Get Audio | telegram | Telegram file | corta |
| 8 | Get Photo | telegram | Telegram file | corta |
| 9 | Format Response5 | set |  | corta |
| 10 | Convert to Binary | convertToFile |  | corta |
| 11 | Download Image | httpRequest | HTTP GET → URL dinámica | corta |
| 12 | Download Audio | httpRequest | HTTP GET → URL dinámica | corta |
| 13 | Request | set |  | corta |
| 14 | Transcribe a recording3 | openAi |  | corta |
| 15 | Change MimeType | code | JS 58 chars | corta |
| 16 | Analyze image | googleGemini |  | corta |
| 17 | Transcribe a recording4 | openAi |  | corta |
| 18 | Image Explainer | chainLlm | agente/cadena LLM | corta |
| 19 | Transcribe a recording | googleGemini |  | corta |
| 20 | Get_User_Data | executeWorkflow | subflujo → **Get User Data** | corta |
| 21 | Format Response Chat Audio | set |  | corta |
| 22 | Transcribe a recording1 | googleGemini |  | corta |
| 23 | Format Response4 | set |  | corta |
| 24 | Format Response6 | set |  | corta |
| 25 | Google Gemini Chat Model1 | lmChatGoogleGemini | modelo (por defecto) | corta |
| 26 | Format Response | set |  | corta |
| 27 | Format Response1 | set |  | corta |
| 28 | Switch Is Registered | switch | decisión | corta |
| 29 | Format Response2 | set |  | corta |
| 30 | User Onboarding | executeWorkflow | subflujo → **Agent_New_User_Onboarding** | corta |
| 31 | Log Access | postgres | SQL: `` | corta |
| 32 | Registered | if | decisión | corta |
| 33 | Attend While wait for response | executeWorkflow | subflujo → **Agent_Waiting_Attendant** (sin esperar) | corta |
| 34 | Get_User_Data_Workflow | executeWorkflow | subflujo → **Get User Data** | corta |
| 35 | Switch | switch | decisión | corta |
| 36 | Manager | agent | agente/cadena LLM | **sigue** |
| 37 | Log Access1 | postgres | SQL: `` | corta |
| 38 | Format Output for WhatsApp | code | JS 1115 chars | corta |
| 39 | Format Output for Telegram | code | JS 1449 chars | corta |
| 40 | Format Output for Web | code | JS 1204 chars | corta |
| 41 | Format output Evolution | code | JS 1115 chars | corta |
| 42 | No Operation, do nothing | noOp |  | corta |
| 43 | researchAgent | toolWorkflow | herramienta IA → **Agent_Research** | corta |
| 44 | emailAgent | toolWorkflow | herramienta IA → **Agent_Gmail** | corta |
| 45 | calendarAgent | toolWorkflow | herramienta IA → **Agent_Calendar** | corta |
| 46 | notesAgent | toolWorkflow | herramienta IA → **Agent_Note_Taking** | corta |
| 47 | reminderAgent | toolWorkflow | herramienta IA → **Agent_Reminders** | corta |
| 48 | makeOutboundCall | toolWorkflow | herramienta IA → **Agent_Make_Call** | corta |
| 49 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 50 | getContactsTool | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 51 | getServicesTool | toolWorkflow | herramienta IA → **Agent_Services** | corta |
| 52 | usersAdminTool | toolWorkflow | herramienta IA → **Agent_New_User_Onboarding** | corta |
| 53 | quoteBillingAndPaymentTool | toolWorkflow | herramienta IA → **Quotes Manager** | corta |
| 54 | anamnesisAgent | toolWorkflow | herramienta IA → **Anamnesis Agent** | corta |
| 55 | getMedicinesTool | toolWorkflow | herramienta IA → **Agent_Medicines** | corta |
| 56 | getPadecimientosTool | toolWorkflow | herramienta IA → **Agent_Padecimientos** | corta |
| 57 | getHorariosAtencionInformacionContacto | postgresTool |  | corta |
| 58 | sendTextMessagesToUsers | toolWorkflow | herramienta IA → **Agent_SendCommunication_To_Users** | corta |
| 59 | clinicSessionAndNoteTakerAgent | toolWorkflow | herramienta IA → **Odontogram Clinic Session** | corta |
| 60 | appointmentsAgent | toolWorkflow | herramienta IA → **Agent_Appointments** | corta |
| 61 | financialQueryAgent | toolWorkflow | herramienta IA → **Agent_Financial_Query** | corta |
| 62 | paymentRegistrationTool | toolWorkflow | herramienta IA → **Agent_Payment_Registration** | corta |
| 63 | cashierAgent | toolWorkflow | herramienta IA → **Agent_Cashier** | corta |
| 64 | dashboardAgent | toolWorkflow | herramienta IA → **Agent_Dashboard** | corta |
| 65 | patientPortalAgent | toolWorkflow | herramienta IA → **Agent_Patient_Portal** | corta |
| 66 | invokeIAHelpTool | toolWorkflow | herramienta IA → **Agent_InvokeIA_Help** | corta |
| 67 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 68 | Parse Agent Output | code | JS 722 chars | corta |
| 69 | Update Error Access | postgres | update en `access_logs` | corta |
| 70 | Send message | whatsApp | WhatsApp Cloud send | corta |
| 71 | Send a text message | telegram | Telegram | **sigue** |
| 72 | Send Message | httpRequest | HTTP POST → Evolution API (WhatsApp) | corta |
| 73 | Update Access | postgres | update en `access_logs` | corta |
| 74 | Edit Fields | set |  | corta |
| 75 | Send a text message1 | telegram | Telegram | corta |

### whatsapp: WhatsApp Trigger

Complejidad **XL** · SQL 3 lee / 2 escribe · 7 code · flags: `VARIAS_ESCRITURAS` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | WhatsApp Trigger | whatsAppTrigger |  | corta |
| 2 | Redirect Message Types1 | switch | decisión | corta |
| 3 | Get Image URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 4 | Get Audio URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 5 | Format Response3 | set |  | corta |
| 6 | Rename Binary Key | code | JS 250 chars | corta |
| 7 | Get Audio | telegram | Telegram file | corta |
| 8 | Get Photo | telegram | Telegram file | corta |
| 9 | Format Response5 | set |  | corta |
| 10 | Convert to Binary | convertToFile |  | corta |
| 11 | Download Image | httpRequest | HTTP GET → URL dinámica | corta |
| 12 | Download Audio | httpRequest | HTTP GET → URL dinámica | corta |
| 13 | Request | set |  | corta |
| 14 | Transcribe a recording3 | openAi |  | corta |
| 15 | Change MimeType | code | JS 58 chars | corta |
| 16 | Analyze image | googleGemini |  | corta |
| 17 | Transcribe a recording4 | openAi |  | corta |
| 18 | Image Explainer | chainLlm | agente/cadena LLM | corta |
| 19 | Transcribe a recording | googleGemini |  | corta |
| 20 | Get_User_Data | executeWorkflow | subflujo → **Get User Data** | corta |
| 21 | Format Response Chat Audio | set |  | corta |
| 22 | Transcribe a recording1 | googleGemini |  | corta |
| 23 | Format Response4 | set |  | corta |
| 24 | Format Response6 | set |  | corta |
| 25 | Google Gemini Chat Model1 | lmChatGoogleGemini | modelo (por defecto) | corta |
| 26 | Format Response | set |  | corta |
| 27 | Format Response1 | set |  | corta |
| 28 | Switch Is Registered | switch | decisión | corta |
| 29 | Format Response2 | set |  | corta |
| 30 | User Onboarding | executeWorkflow | subflujo → **Agent_New_User_Onboarding** | corta |
| 31 | Log Access | postgres | SQL: `` | corta |
| 32 | Registered | if | decisión | corta |
| 33 | Attend While wait for response | executeWorkflow | subflujo → **Agent_Waiting_Attendant** (sin esperar) | corta |
| 34 | Get_User_Data_Workflow | executeWorkflow | subflujo → **Get User Data** | corta |
| 35 | Switch | switch | decisión | corta |
| 36 | Manager | agent | agente/cadena LLM | **sigue** |
| 37 | Log Access1 | postgres | SQL: `` | corta |
| 38 | Format Output for WhatsApp | code | JS 1115 chars | corta |
| 39 | Format Output for Telegram | code | JS 1449 chars | corta |
| 40 | Format Output for Web | code | JS 1204 chars | corta |
| 41 | Format output Evolution | code | JS 1115 chars | corta |
| 42 | No Operation, do nothing | noOp |  | corta |
| 43 | researchAgent | toolWorkflow | herramienta IA → **Agent_Research** | corta |
| 44 | emailAgent | toolWorkflow | herramienta IA → **Agent_Gmail** | corta |
| 45 | calendarAgent | toolWorkflow | herramienta IA → **Agent_Calendar** | corta |
| 46 | notesAgent | toolWorkflow | herramienta IA → **Agent_Note_Taking** | corta |
| 47 | reminderAgent | toolWorkflow | herramienta IA → **Agent_Reminders** | corta |
| 48 | makeOutboundCall | toolWorkflow | herramienta IA → **Agent_Make_Call** | corta |
| 49 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 50 | getContactsTool | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 51 | getServicesTool | toolWorkflow | herramienta IA → **Agent_Services** | corta |
| 52 | usersAdminTool | toolWorkflow | herramienta IA → **Agent_New_User_Onboarding** | corta |
| 53 | quoteBillingAndPaymentTool | toolWorkflow | herramienta IA → **Quotes Manager** | corta |
| 54 | anamnesisAgent | toolWorkflow | herramienta IA → **Anamnesis Agent** | corta |
| 55 | getMedicinesTool | toolWorkflow | herramienta IA → **Agent_Medicines** | corta |
| 56 | getPadecimientosTool | toolWorkflow | herramienta IA → **Agent_Padecimientos** | corta |
| 57 | getHorariosAtencionInformacionContacto | postgresTool |  | corta |
| 58 | sendTextMessagesToUsers | toolWorkflow | herramienta IA → **Agent_SendCommunication_To_Users** | corta |
| 59 | clinicSessionAndNoteTakerAgent | toolWorkflow | herramienta IA → **Odontogram Clinic Session** | corta |
| 60 | appointmentsAgent | toolWorkflow | herramienta IA → **Agent_Appointments** | corta |
| 61 | financialQueryAgent | toolWorkflow | herramienta IA → **Agent_Financial_Query** | corta |
| 62 | paymentRegistrationTool | toolWorkflow | herramienta IA → **Agent_Payment_Registration** | corta |
| 63 | cashierAgent | toolWorkflow | herramienta IA → **Agent_Cashier** | corta |
| 64 | dashboardAgent | toolWorkflow | herramienta IA → **Agent_Dashboard** | corta |
| 65 | patientPortalAgent | toolWorkflow | herramienta IA → **Agent_Patient_Portal** | corta |
| 66 | invokeIAHelpTool | toolWorkflow | herramienta IA → **Agent_InvokeIA_Help** | corta |
| 67 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 68 | Parse Agent Output | code | JS 722 chars | corta |
| 69 | Update Error Access | postgres | update en `access_logs` | corta |
| 70 | Send message | whatsApp | WhatsApp Cloud send | corta |
| 71 | Send a text message | telegram | Telegram | **sigue** |
| 72 | Send Message | httpRequest | HTTP POST → Evolution API (WhatsApp) | corta |
| 73 | Update Access | postgres | update en `access_logs` | corta |
| 74 | Edit Fields | set |  | corta |
| 75 | Send a text message1 | telegram | Telegram | corta |

### telegram: Telegram Trigger

Complejidad **XL** · SQL 3 lee / 2 escribe · 7 code · flags: `VARIAS_ESCRITURAS` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Telegram Trigger | telegramTrigger |  | corta |
| 2 | Redirect Message Types1 | switch | decisión | corta |
| 3 | Get Image URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 4 | Get Audio URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 5 | Format Response3 | set |  | corta |
| 6 | Rename Binary Key | code | JS 250 chars | corta |
| 7 | Get Audio | telegram | Telegram file | corta |
| 8 | Get Photo | telegram | Telegram file | corta |
| 9 | Format Response5 | set |  | corta |
| 10 | Convert to Binary | convertToFile |  | corta |
| 11 | Download Image | httpRequest | HTTP GET → URL dinámica | corta |
| 12 | Download Audio | httpRequest | HTTP GET → URL dinámica | corta |
| 13 | Request | set |  | corta |
| 14 | Transcribe a recording3 | openAi |  | corta |
| 15 | Change MimeType | code | JS 58 chars | corta |
| 16 | Analyze image | googleGemini |  | corta |
| 17 | Transcribe a recording4 | openAi |  | corta |
| 18 | Image Explainer | chainLlm | agente/cadena LLM | corta |
| 19 | Transcribe a recording | googleGemini |  | corta |
| 20 | Get_User_Data | executeWorkflow | subflujo → **Get User Data** | corta |
| 21 | Format Response Chat Audio | set |  | corta |
| 22 | Transcribe a recording1 | googleGemini |  | corta |
| 23 | Format Response4 | set |  | corta |
| 24 | Format Response6 | set |  | corta |
| 25 | Google Gemini Chat Model1 | lmChatGoogleGemini | modelo (por defecto) | corta |
| 26 | Format Response | set |  | corta |
| 27 | Format Response1 | set |  | corta |
| 28 | Switch Is Registered | switch | decisión | corta |
| 29 | Format Response2 | set |  | corta |
| 30 | User Onboarding | executeWorkflow | subflujo → **Agent_New_User_Onboarding** | corta |
| 31 | Log Access | postgres | SQL: `` | corta |
| 32 | Registered | if | decisión | corta |
| 33 | Attend While wait for response | executeWorkflow | subflujo → **Agent_Waiting_Attendant** (sin esperar) | corta |
| 34 | Get_User_Data_Workflow | executeWorkflow | subflujo → **Get User Data** | corta |
| 35 | Switch | switch | decisión | corta |
| 36 | Manager | agent | agente/cadena LLM | **sigue** |
| 37 | Log Access1 | postgres | SQL: `` | corta |
| 38 | Format Output for WhatsApp | code | JS 1115 chars | corta |
| 39 | Format Output for Telegram | code | JS 1449 chars | corta |
| 40 | Format Output for Web | code | JS 1204 chars | corta |
| 41 | Format output Evolution | code | JS 1115 chars | corta |
| 42 | No Operation, do nothing | noOp |  | corta |
| 43 | researchAgent | toolWorkflow | herramienta IA → **Agent_Research** | corta |
| 44 | emailAgent | toolWorkflow | herramienta IA → **Agent_Gmail** | corta |
| 45 | calendarAgent | toolWorkflow | herramienta IA → **Agent_Calendar** | corta |
| 46 | notesAgent | toolWorkflow | herramienta IA → **Agent_Note_Taking** | corta |
| 47 | reminderAgent | toolWorkflow | herramienta IA → **Agent_Reminders** | corta |
| 48 | makeOutboundCall | toolWorkflow | herramienta IA → **Agent_Make_Call** | corta |
| 49 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 50 | getContactsTool | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 51 | getServicesTool | toolWorkflow | herramienta IA → **Agent_Services** | corta |
| 52 | usersAdminTool | toolWorkflow | herramienta IA → **Agent_New_User_Onboarding** | corta |
| 53 | quoteBillingAndPaymentTool | toolWorkflow | herramienta IA → **Quotes Manager** | corta |
| 54 | anamnesisAgent | toolWorkflow | herramienta IA → **Anamnesis Agent** | corta |
| 55 | getMedicinesTool | toolWorkflow | herramienta IA → **Agent_Medicines** | corta |
| 56 | getPadecimientosTool | toolWorkflow | herramienta IA → **Agent_Padecimientos** | corta |
| 57 | getHorariosAtencionInformacionContacto | postgresTool |  | corta |
| 58 | sendTextMessagesToUsers | toolWorkflow | herramienta IA → **Agent_SendCommunication_To_Users** | corta |
| 59 | clinicSessionAndNoteTakerAgent | toolWorkflow | herramienta IA → **Odontogram Clinic Session** | corta |
| 60 | appointmentsAgent | toolWorkflow | herramienta IA → **Agent_Appointments** | corta |
| 61 | financialQueryAgent | toolWorkflow | herramienta IA → **Agent_Financial_Query** | corta |
| 62 | paymentRegistrationTool | toolWorkflow | herramienta IA → **Agent_Payment_Registration** | corta |
| 63 | cashierAgent | toolWorkflow | herramienta IA → **Agent_Cashier** | corta |
| 64 | dashboardAgent | toolWorkflow | herramienta IA → **Agent_Dashboard** | corta |
| 65 | patientPortalAgent | toolWorkflow | herramienta IA → **Agent_Patient_Portal** | corta |
| 66 | invokeIAHelpTool | toolWorkflow | herramienta IA → **Agent_InvokeIA_Help** | corta |
| 67 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 68 | Parse Agent Output | code | JS 722 chars | corta |
| 69 | Update Error Access | postgres | update en `access_logs` | corta |
| 70 | Send message | whatsApp | WhatsApp Cloud send | corta |
| 71 | Send a text message | telegram | Telegram | **sigue** |
| 72 | Send Message | httpRequest | HTTP POST → Evolution API (WhatsApp) | corta |
| 73 | Update Access | postgres | update en `access_logs` | corta |
| 74 | Edit Fields | set |  | corta |
| 75 | Send a text message1 | telegram | Telegram | corta |

### gmail: Gmail Trigger

Complejidad **XL** · SQL 3 lee / 2 escribe · 7 code · flags: `VARIAS_ESCRITURAS` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Gmail Trigger | gmailTrigger |  | corta |
| 2 | Redirect Message Types1 | switch | decisión | corta |
| 3 | Get Image URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 4 | Get Audio URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 5 | Format Response3 | set |  | corta |
| 6 | Rename Binary Key | code | JS 250 chars | corta |
| 7 | Get Audio | telegram | Telegram file | corta |
| 8 | Get Photo | telegram | Telegram file | corta |
| 9 | Format Response5 | set |  | corta |
| 10 | Convert to Binary | convertToFile |  | corta |
| 11 | Download Image | httpRequest | HTTP GET → URL dinámica | corta |
| 12 | Download Audio | httpRequest | HTTP GET → URL dinámica | corta |
| 13 | Request | set |  | corta |
| 14 | Transcribe a recording3 | openAi |  | corta |
| 15 | Change MimeType | code | JS 58 chars | corta |
| 16 | Analyze image | googleGemini |  | corta |
| 17 | Transcribe a recording4 | openAi |  | corta |
| 18 | Image Explainer | chainLlm | agente/cadena LLM | corta |
| 19 | Transcribe a recording | googleGemini |  | corta |
| 20 | Get_User_Data | executeWorkflow | subflujo → **Get User Data** | corta |
| 21 | Format Response Chat Audio | set |  | corta |
| 22 | Transcribe a recording1 | googleGemini |  | corta |
| 23 | Format Response4 | set |  | corta |
| 24 | Format Response6 | set |  | corta |
| 25 | Google Gemini Chat Model1 | lmChatGoogleGemini | modelo (por defecto) | corta |
| 26 | Format Response | set |  | corta |
| 27 | Format Response1 | set |  | corta |
| 28 | Switch Is Registered | switch | decisión | corta |
| 29 | Format Response2 | set |  | corta |
| 30 | User Onboarding | executeWorkflow | subflujo → **Agent_New_User_Onboarding** | corta |
| 31 | Log Access | postgres | SQL: `` | corta |
| 32 | Registered | if | decisión | corta |
| 33 | Attend While wait for response | executeWorkflow | subflujo → **Agent_Waiting_Attendant** (sin esperar) | corta |
| 34 | Get_User_Data_Workflow | executeWorkflow | subflujo → **Get User Data** | corta |
| 35 | Switch | switch | decisión | corta |
| 36 | Manager | agent | agente/cadena LLM | **sigue** |
| 37 | Log Access1 | postgres | SQL: `` | corta |
| 38 | Format Output for WhatsApp | code | JS 1115 chars | corta |
| 39 | Format Output for Telegram | code | JS 1449 chars | corta |
| 40 | Format Output for Web | code | JS 1204 chars | corta |
| 41 | Format output Evolution | code | JS 1115 chars | corta |
| 42 | No Operation, do nothing | noOp |  | corta |
| 43 | researchAgent | toolWorkflow | herramienta IA → **Agent_Research** | corta |
| 44 | emailAgent | toolWorkflow | herramienta IA → **Agent_Gmail** | corta |
| 45 | calendarAgent | toolWorkflow | herramienta IA → **Agent_Calendar** | corta |
| 46 | notesAgent | toolWorkflow | herramienta IA → **Agent_Note_Taking** | corta |
| 47 | reminderAgent | toolWorkflow | herramienta IA → **Agent_Reminders** | corta |
| 48 | makeOutboundCall | toolWorkflow | herramienta IA → **Agent_Make_Call** | corta |
| 49 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 50 | getContactsTool | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 51 | getServicesTool | toolWorkflow | herramienta IA → **Agent_Services** | corta |
| 52 | usersAdminTool | toolWorkflow | herramienta IA → **Agent_New_User_Onboarding** | corta |
| 53 | quoteBillingAndPaymentTool | toolWorkflow | herramienta IA → **Quotes Manager** | corta |
| 54 | anamnesisAgent | toolWorkflow | herramienta IA → **Anamnesis Agent** | corta |
| 55 | getMedicinesTool | toolWorkflow | herramienta IA → **Agent_Medicines** | corta |
| 56 | getPadecimientosTool | toolWorkflow | herramienta IA → **Agent_Padecimientos** | corta |
| 57 | getHorariosAtencionInformacionContacto | postgresTool |  | corta |
| 58 | sendTextMessagesToUsers | toolWorkflow | herramienta IA → **Agent_SendCommunication_To_Users** | corta |
| 59 | clinicSessionAndNoteTakerAgent | toolWorkflow | herramienta IA → **Odontogram Clinic Session** | corta |
| 60 | appointmentsAgent | toolWorkflow | herramienta IA → **Agent_Appointments** | corta |
| 61 | financialQueryAgent | toolWorkflow | herramienta IA → **Agent_Financial_Query** | corta |
| 62 | paymentRegistrationTool | toolWorkflow | herramienta IA → **Agent_Payment_Registration** | corta |
| 63 | cashierAgent | toolWorkflow | herramienta IA → **Agent_Cashier** | corta |
| 64 | dashboardAgent | toolWorkflow | herramienta IA → **Agent_Dashboard** | corta |
| 65 | patientPortalAgent | toolWorkflow | herramienta IA → **Agent_Patient_Portal** | corta |
| 66 | invokeIAHelpTool | toolWorkflow | herramienta IA → **Agent_InvokeIA_Help** | corta |
| 67 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 68 | Parse Agent Output | code | JS 722 chars | corta |
| 69 | Update Error Access | postgres | update en `access_logs` | corta |
| 70 | Send message | whatsApp | WhatsApp Cloud send | corta |
| 71 | Send a text message | telegram | Telegram | **sigue** |
| 72 | Send Message | httpRequest | HTTP POST → Evolution API (WhatsApp) | corta |
| 73 | Update Access | postgres | update en `access_logs` | corta |
| 74 | Edit Fields | set |  | corta |
| 75 | Send a text message1 | telegram | Telegram | corta |

### POST `/api/chat/message`

Complejidad **XL** · SQL 3 lee / 2 escribe · 7 code · flags: `VARIAS_ESCRITURAS` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/chat/message | webhook | POST /api/chat/message · auth=jwtAuth · respuesta=onReceived | corta |
| 2 | Redirect Message Types1 | switch | decisión | corta |
| 3 | Get Image URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 4 | Get Audio URL | whatsApp | WhatsApp Cloud mediaUrlGet | corta |
| 5 | Format Response3 | set |  | corta |
| 6 | Rename Binary Key | code | JS 250 chars | corta |
| 7 | Get Audio | telegram | Telegram file | corta |
| 8 | Get Photo | telegram | Telegram file | corta |
| 9 | Format Response5 | set |  | corta |
| 10 | Convert to Binary | convertToFile |  | corta |
| 11 | Download Image | httpRequest | HTTP GET → URL dinámica | corta |
| 12 | Download Audio | httpRequest | HTTP GET → URL dinámica | corta |
| 13 | Request | set |  | corta |
| 14 | Transcribe a recording3 | openAi |  | corta |
| 15 | Change MimeType | code | JS 58 chars | corta |
| 16 | Analyze image | googleGemini |  | corta |
| 17 | Transcribe a recording4 | openAi |  | corta |
| 18 | Image Explainer | chainLlm | agente/cadena LLM | corta |
| 19 | Transcribe a recording | googleGemini |  | corta |
| 20 | Get_User_Data | executeWorkflow | subflujo → **Get User Data** | corta |
| 21 | Format Response Chat Audio | set |  | corta |
| 22 | Transcribe a recording1 | googleGemini |  | corta |
| 23 | Format Response4 | set |  | corta |
| 24 | Format Response6 | set |  | corta |
| 25 | Google Gemini Chat Model1 | lmChatGoogleGemini | modelo (por defecto) | corta |
| 26 | Format Response | set |  | corta |
| 27 | Format Response1 | set |  | corta |
| 28 | Switch Is Registered | switch | decisión | corta |
| 29 | Format Response2 | set |  | corta |
| 30 | User Onboarding | executeWorkflow | subflujo → **Agent_New_User_Onboarding** | corta |
| 31 | Log Access | postgres | SQL: `` | corta |
| 32 | Registered | if | decisión | corta |
| 33 | Attend While wait for response | executeWorkflow | subflujo → **Agent_Waiting_Attendant** (sin esperar) | corta |
| 34 | Get_User_Data_Workflow | executeWorkflow | subflujo → **Get User Data** | corta |
| 35 | Switch | switch | decisión | corta |
| 36 | Manager | agent | agente/cadena LLM | **sigue** |
| 37 | Log Access1 | postgres | SQL: `` | corta |
| 38 | Format Output for WhatsApp | code | JS 1115 chars | corta |
| 39 | Format Output for Telegram | code | JS 1449 chars | corta |
| 40 | Format Output for Web | code | JS 1204 chars | corta |
| 41 | Format output Evolution | code | JS 1115 chars | corta |
| 42 | No Operation, do nothing | noOp |  | corta |
| 43 | researchAgent | toolWorkflow | herramienta IA → **Agent_Research** | corta |
| 44 | emailAgent | toolWorkflow | herramienta IA → **Agent_Gmail** | corta |
| 45 | calendarAgent | toolWorkflow | herramienta IA → **Agent_Calendar** | corta |
| 46 | notesAgent | toolWorkflow | herramienta IA → **Agent_Note_Taking** | corta |
| 47 | reminderAgent | toolWorkflow | herramienta IA → **Agent_Reminders** | corta |
| 48 | makeOutboundCall | toolWorkflow | herramienta IA → **Agent_Make_Call** | corta |
| 49 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 50 | getContactsTool | toolWorkflow | herramienta IA → **Agent_Get_Contacts** | corta |
| 51 | getServicesTool | toolWorkflow | herramienta IA → **Agent_Services** | corta |
| 52 | usersAdminTool | toolWorkflow | herramienta IA → **Agent_New_User_Onboarding** | corta |
| 53 | quoteBillingAndPaymentTool | toolWorkflow | herramienta IA → **Quotes Manager** | corta |
| 54 | anamnesisAgent | toolWorkflow | herramienta IA → **Anamnesis Agent** | corta |
| 55 | getMedicinesTool | toolWorkflow | herramienta IA → **Agent_Medicines** | corta |
| 56 | getPadecimientosTool | toolWorkflow | herramienta IA → **Agent_Padecimientos** | corta |
| 57 | getHorariosAtencionInformacionContacto | postgresTool |  | corta |
| 58 | sendTextMessagesToUsers | toolWorkflow | herramienta IA → **Agent_SendCommunication_To_Users** | corta |
| 59 | clinicSessionAndNoteTakerAgent | toolWorkflow | herramienta IA → **Odontogram Clinic Session** | corta |
| 60 | appointmentsAgent | toolWorkflow | herramienta IA → **Agent_Appointments** | corta |
| 61 | financialQueryAgent | toolWorkflow | herramienta IA → **Agent_Financial_Query** | corta |
| 62 | paymentRegistrationTool | toolWorkflow | herramienta IA → **Agent_Payment_Registration** | corta |
| 63 | cashierAgent | toolWorkflow | herramienta IA → **Agent_Cashier** | corta |
| 64 | dashboardAgent | toolWorkflow | herramienta IA → **Agent_Dashboard** | corta |
| 65 | patientPortalAgent | toolWorkflow | herramienta IA → **Agent_Patient_Portal** | corta |
| 66 | invokeIAHelpTool | toolWorkflow | herramienta IA → **Agent_InvokeIA_Help** | corta |
| 67 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 68 | Parse Agent Output | code | JS 722 chars | corta |
| 69 | Update Error Access | postgres | update en `access_logs` | corta |
| 70 | Send message | whatsApp | WhatsApp Cloud send | corta |
| 71 | Send a text message | telegram | Telegram | **sigue** |
| 72 | Send Message | httpRequest | HTTP POST → Evolution API (WhatsApp) | corta |
| 73 | Update Access | postgres | update en `access_logs` | corta |
| 74 | Edit Fields | set |  | corta |
| 75 | Send a text message1 | telegram | Telegram | corta |
