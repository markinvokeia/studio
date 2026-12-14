<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Endpoints de n8n (webhooks)

Un renglón por webhook de los workflows no archivados. **Activo** = el workflow está activo en n8n. **Front** = la ruta está en `src/constants/routes.ts`.

Flags: `SIN_AUTH` webhook sin JWT · `SQL_INTERPOLADO` SQL armado con `{{ }}` (riesgo de inyección) · `VARIAS_ESCRITURAS` 2+ escrituras (necesita transacción) · `ESCRITURA_IGNORA_ERROR` una escritura con *continue on fail* · `HTTP_A_N8N` llama a otro webhook de n8n por HTTP · `IA` usa LLM · `BINARIO` responde un archivo · `ULTIMO_NODO_*` la respuesta es la salida del último nodo (primer ítem o todos) · `BUCLE` itera con splitInBatches.

Complejidad: S ≤ 12 · M ≤ 30 · L ≤ 70 · XL > 70 (pasos + 3×escrituras + 2×code + IA×4 + externos×3 + subflujos×2).

## Autenticación y sesión — ola 1 (9)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | GET | `/api/auth/check-requirements-first-password` | [Check requirements for first time password - Endpoint](flujos/check-requirements-for-first-time-password-endpoint.md) | 3 | 0/0 | 0 | Check requirements for first time password |  |  | S |
| sí | sí | POST | `/api/auth/first-time-password-token` | [First time password - Admin send token](flujos/first-time-password-admin-send-token.md) | 10 | 0/1 | 1 | Check requirements for first time password, Send Email |  |  | M |
| sí | sí | POST | `/api/auth/login` | [User Login Workflow](flujos/user-login-workflow.md) | 11 | 1/0 | 2 |  |  | `SIN_AUTH` | M |
| sí | sí | POST | `/api/auth/logout` | [User Logout Workflow](flujos/user-logout-workflow.md) | 7 | 2/0 | 0 |  |  |  | S |
| sí | sí | POST | `/api/auth/password-change` | [Change Password](flujos/change-password.md) | 22 | 1/1 | 0 | Password strong validation |  |  | M |
| sí | sí | POST | `/api/auth/recover/change` | [Password Recovery - Endpoint](flujos/password-recovery-endpoint.md) | 19 | 1/1 | 0 | Password strong validation |  | `SIN_AUTH` | M |
| sí | sí | POST | `/api/auth/recover/email` | [Password Recovery - Send Email](flujos/password-recovery-send-email.md) | 10 | 1/0 | 0 | Send Email |  | `SIN_AUTH` | S |
| sí | sí | POST | `/api/auth/set-first-password` | [Set First Time Password Endpoint](flujos/set-first-time-password-endpoint.md) | 26 | 1/1 | 1 | Password strong validation |  | `SIN_AUTH` | L |
| sí | sí | GET | `/auth/me` | [User Data](flujos/user-data.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_PRIMERO` | S |

## Licencias — ola 1 (5)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | POST | `/license` | [All Licensing Workflows](flujos/all-licensing-workflows.md) | 5 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/license` | [All Licensing Workflows](flujos/all-licensing-workflows.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | sí | GET | `/reports/users-by-role` | [All Licensing Workflows](flujos/all-licensing-workflows.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | sí | GET | `/subscriptions` | [All Licensing Workflows](flujos/all-licensing-workflows.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | sí | POST | `/subscriptions` | [All Licensing Workflows](flujos/all-licensing-workflows.md) | 5 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |

## Asistente, ayuda y voz — ola 2 (15)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | POST | `/ai/enhance-text` | [AI — Enhance Text](flujos/ai-enhance-text.md) | 5 | 0/0 | 1 |  |  | `IA` | M |
| sí | sí | POST | `/help/assistant/chat` | [Help - Asistente Chat](flujos/help-asistente-chat.md) | 11 | 2/1 | 4 |  |  | `IA` | L |
| sí | sí | POST | `/help/assistant/feedback` | [Help - Asistente Feedback](flujos/help-asistente-feedback.md) | 5 | 0/1 | 2 |  |  |  | S |
| sí | sí | POST | `/help/catalog/sync` | [Help - Catálogo Sync](flujos/help-catalogo-sync.md) | 5 | 0/1 | 2 |  |  |  | M |
| sí | sí | GET | `/help/catalog/version` | [Help - Catálogo Versión](flujos/help-catalogo-version.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | sí | GET | `/help/insights` | [Help - Métricas](flujos/help-metricas.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | sí | POST | `/help/onboarding/progress` | [Help - Onboarding Progreso](flujos/help-onboarding-progreso.md) | 5 | 0/1 | 2 |  |  |  | M |
| sí | sí | GET | `/help/onboarding/status` | [Help - Onboarding Estado](flujos/help-onboarding-estado.md) | 5 | 0/1 | 2 |  |  |  | S |
| sí | sí | GET | `/help/settings` | [Help - Ajustes](flujos/help-ajustes.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | sí | POST | `/help/support/update` | [Help - Soporte Actualizar](flujos/help-soporte-actualizar.md) | 5 | 0/1 | 2 |  |  |  | M |
| sí | sí | GET | `/help/videos` | [Help - Videos](flujos/help-videos.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | — | POST | `/help/videos/queue` | [Help - Video Cola](flujos/help-video-cola.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | — | POST | `/help/videos/register` | [Help - Video Registrar](flujos/help-video-registrar.md) | 5 | 0/1 | 2 |  |  |  | M |
| sí | sí | POST | `/help/videos/request` | [Help - Video Pedido](flujos/help-video-pedido.md) | 5 | 0/1 | 2 |  |  |  | M |
| sí | sí | POST | `/voice/interpret` | [Voz - Interpretar](flujos/voz-interpretar.md) | 6 | 0/0 | 2 |  |  | `IA` | L |

## Configuración y catálogos — ola 2 (87)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | GET | `/access_logs` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/audit_logs` | [Web APIs](flujos/web-apis.md) | 4 | 1/0 | 2 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/audit_logs/entities` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/audit_logs/entity_history` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/calendars` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/calendars_noauth` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `SIN_AUTH` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/catalogo_condiciones_dentales` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/catalogo_medicamentos` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/catalogo_medicamentos/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/catalogo_medicamentos/upsert` | [Web APIs](flujos/web-apis.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/catalogo_padecimientos` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/catalogo_superficies_dentales` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/clinic` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/clinic/logo` | [Web APIs](flujos/web-apis.md) | 4 | 1/0 | 0 |  | Google Drive | `SIN_AUTH` `BINARIO` | S |
| sí | sí | GET | `/clinic/preferences` | [Clinic Preferences — Upsert](flujos/clinic-preferences-upsert.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/clinic/preferences/upsert` | [Clinic Preferences — Upsert](flujos/clinic-preferences-upsert.md) | 5 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/clinic/update` | [Web APIs](flujos/web-apis.md) | 11 | 1/2 | 0 |  | Google Drive | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | DELETE | `/condicionesdentales/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/condicionesdentales/upsert` | [Web APIs](flujos/web-apis.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | — | GET | `/config/sequence` | [Sequences CRUD](flujos/sequences-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/config/sequences` | [Sequences CRUD](flujos/sequences-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/config/sequences-id` | [Sequences CRUD](flujos/sequences-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/config/sequences/delete` | [Sequences CRUD](flujos/sequences-crud.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/config/sequences/upsert` | [Sequences CRUD](flujos/sequences-crud.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/configs` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/configs/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/configs/upsert` | [Web APIs](flujos/web-apis.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/dashboard_invoice_status` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/dashboard_new_vs_recurring_patients` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/dashboard_sales_by_service` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/dashboard_sales_summary` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/dashboard_summary` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/error_logs` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/exceptions` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/grupo_proveedor` | [Providers Groups](flujos/providers-groups.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/grupo_proveedor` | [Providers Groups](flujos/providers-groups.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/grupo_proveedor` | [Providers Groups](flujos/providers-groups.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/grupo_proveedor/asignar` | [Providers Groups](flujos/providers-groups.md) | 3 | 0/1 | 0 |  |  |  | S |
| sí | sí | GET | `/grupo_proveedor/proveedores` | [Providers Groups](flujos/providers-groups.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/grupo_proveedor/quitar` | [Providers Groups](flujos/providers-groups.md) | 3 | 0/1 | 0 |  |  |  | S |
| sí | sí | GET | `/grupos_proveedor` | [Providers Groups](flujos/providers-groups.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/hooks/events` | [Hooks — Registry All CRUD](flujos/hooks-registry-all-crud.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | — | DELETE | `/hooks/events/delete` | [Hooks — Registry All CRUD](flujos/hooks-registry-all-crud.md) | 4 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/hooks/events/upsert` | [Hooks — Registry All CRUD](flujos/hooks-registry-all-crud.md) | 6 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | DELETE | `/hooks/registry/delete` | [Hooks — Registry All CRUD](flujos/hooks-registry-all-crud.md) | 4 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/hooks/registry/upsert` | [Hooks — Registry All CRUD](flujos/hooks-registry-all-crud.md) | 6 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/messages_logs` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/mutual-societies` | [Mutual society](flujos/mutual-society.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/mutual-society` | [Mutual society](flujos/mutual-society.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/mutual-society` | [Mutual society](flujos/mutual-society.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/mutual-society` | [Mutual society](flujos/mutual-society.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/mutual-society/user` | [Mutual society](flujos/mutual-society.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/orders` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/padecimientos/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/padecimientos/upsert` | [Web APIs](flujos/web-apis.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | DELETE | `/permisos/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/permisos/upsert` | [Web APIs](flujos/web-apis.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/permission_users` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/permissions` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/proveedor/grupos` | [Providers Groups](flujos/providers-groups.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/proveedor/grupos` | [Providers Groups](flujos/providers-groups.md) | 3 | 0/1 | 0 |  |  |  | S |
| sí | — | GET | `/public/clinic` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 0 |  |  | `SIN_AUTH` | S |
| sí | sí | DELETE | `/role_permisos/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/role_permisos/upsert` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/role_permissions` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/role_permissions/bulk_assign` | [Web APIs](flujos/web-apis.md) | 6 | 0/2 | 1 |  |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | GET | `/role_users` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/role_users/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/role_users/upsert` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/roles` | [Web APIs](flujos/web-apis.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/roles/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/roles/upsert` | [Web APIs](flujos/web-apis.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/schedules` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/schedules_noauth` | [Web APIs](flujos/web-apis.md) | 3 | 1/0 | 1 |  |  | `SIN_AUTH` `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/sede` | [Sedes](flujos/sedes.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/sede` | [Sedes](flujos/sedes.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/sede` | [Sedes](flujos/sedes.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/sedes` | [Sedes](flujos/sedes.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/sedes_noauth` | [Sedes](flujos/sedes.md) | 4 | 1/0 | 0 |  |  | `SIN_AUTH` | S |
| sí | sí | DELETE | `/superficiesdentales/delete` | [Web APIs](flujos/web-apis.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/superficiesdentales/upsert` | [Web APIs](flujos/web-apis.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/system/communication-template` | [Communication Templates CRUD](flujos/communication-templates-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/system/communication-templates` | [Communication Templates CRUD](flujos/communication-templates-crud.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/system/communication-templates` | [Communication Templates CRUD](flujos/communication-templates-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/system/communication-templates` | [Communication Templates CRUD](flujos/communication-templates-crud.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/users/active-sede` | [Sedes](flujos/sedes.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/users/active-sede` | [Sedes](flujos/sedes.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |

## Usuarios, pacientes, roles y permisos — ola 3 (51)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | POST | `/ai/doctor/query` | [Users Workflows](flujos/users-workflows.md) | 14 | 5/0 | 2 | Get User Data |  | `IA` | L |
| sí | — | GET | `/debtors` | [Users Workflows](flujos/users-workflows.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/grupo_paciente` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/grupo_paciente` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/grupo_paciente` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/grupo_paciente/asignar` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/grupo_paciente/pacientes` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/grupo_paciente/quitar` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/grupo_paciente/servicios` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/grupo_paciente/servicios/asignar` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/grupo_paciente/servicios/quitar` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/grupos_paciente` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/paciente/grupos` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/paciente/grupos` | [Grupos de pacientes - Grupos del paciente](flujos/grupos-de-pacientes-grupos-del-paciente.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/patient/discharge` | [Users Workflows](flujos/users-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/patient/discharge` | [Users Workflows](flujos/users-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/patient/discharge/cancel` | [Users Workflows](flujos/users-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | PATCH | `/roles/assign` | [Users Workflows](flujos/users-workflows.md) | 6 | 1/1 | 1 |  |  |  | S |
| sí | sí | GET | `/roles/user_roles` | [Users Workflows](flujos/users-workflows.md) | 3 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | PATCH | `/services/assign` | [Users Workflows](flujos/users-workflows.md) | 7 | 1/1 | 1 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/services/user_services` | [Users Workflows](flujos/users-workflows.md) | 3 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | — | GET | `/user` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/user_contact` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user_dependant` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user_financial` | [Users Workflows](flujos/users-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/user_invoices` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user_logs` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user_orders` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user_payments` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user_quotes` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user_quotes_invoices` | [Users Workflows](flujos/users-workflows.md) | 7 | 2/0 | 2 |  |  |  | S |
| sí | — | GET | `/user_roles` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | — | GET | `/user_services` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user/financial-summary/print` | [Users Workflows](flujos/users-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/user/notes` | [Users Workflows](flujos/users-workflows.md) | 2 | 0/1 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/users` | [Users Workflows](flujos/users-workflows.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/users_services` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | PUT | `/users/activate` | [Users Workflows](flujos/users-workflows.md) | 5 | 0/1 | 0 | Check security |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/users/dependents` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/users/doctors` | [Users Workflows](flujos/users-workflows.md) | 3 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | — | GET | `/users/doctors_noauth` | [Users Workflows](flujos/users-workflows.md) | 3 | 1/0 | 0 |  |  | `SIN_AUTH` `ULTIMO_NODO_TODOS` | S |
| sí | — | GET | `/users/patients` | [Users Workflows](flujos/users-workflows.md) | 3 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | — | GET | `/users/patients_noauth` | [Users Workflows](flujos/users-workflows.md) | 3 | 1/0 | 0 |  |  | `SIN_AUTH` `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/users/preferences` | [Users Workflows](flujos/users-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/users/preferences` | [Users Workflows](flujos/users-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/users/responsible` | [Users Workflows](flujos/users-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/users/send_email` | [Users Workflows](flujos/users-workflows.md) | 6 | 1/0 | 0 |  | Gmail |  | S |
| sí | sí | GET | `/users/signature` | [Users — Signature Upload](flujos/users-signature-upload.md) | 7 | 1/0 | 1 |  | Google Drive | `SIN_AUTH` `BINARIO` | S |
| sí | sí | DELETE | `/users/signature/delete` | [Users — Signature Upload](flujos/users-signature-upload.md) | 6 | 0/1 | 2 |  | Google Drive | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/users/signature/upload` | [Users — Signature Upload](flujos/users-signature-upload.md) | 8 | 1/1 | 2 |  | Google Drive | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/users/upsert` | [Users Workflows](flujos/users-workflows.md) | 39 | 10/3 | 2 |  |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | L |

## Reportes y panel gerencial — ola 4 (26)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | GET | `/dashboard/evolucion-mensual` | [Dashboard Gerencial](flujos/dashboard-gerencial.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/dashboard/executive-summary` | [Dashboard Gerencial](flujos/dashboard-gerencial.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/dashboard/pacientes-por-dia` | [Dashboard Gerencial](flujos/dashboard-gerencial.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/dashboard/produccion-sucursal` | [Dashboard Gerencial](flujos/dashboard-gerencial.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/dashboard/ventas-por-servicio` | [Dashboard Gerencial](flujos/dashboard-gerencial.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/balance-mensual` | [Reportes - Balance Mensual](flujos/reportes-balance-mensual.md) | 8 | 2/0 | 1 |  |  |  | M |
| sí | sí | GET | `/reports/cancelaciones` | [Reportes - Bloque Agenda](flujos/reportes-bloque-agenda.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/cierre-caja` | [Reportes - Bloque Operacional](flujos/reportes-bloque-operacional.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/cobros-dia` | [Reportes - Bloque Operacional](flujos/reportes-bloque-operacional.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/comparativo-produccion` | [Reportes - Bloque Producción Clínica](flujos/reportes-bloque-produccion-clinica.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/reports/cuentas-corrientes` | [Reportes - Bloque Operacional](flujos/reportes-bloque-operacional.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/deudores` | [Reportes - Bloque Ingresos](flujos/reportes-bloque-ingresos.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/estado-presupuestos` | [Reportes - Bloque Operacional](flujos/reportes-bloque-operacional.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/estado-resultados` | [Reportes - Bloque Gestión](flujos/reportes-bloque-gestion.md) | 5 | 2/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/facturacion-cobranza` | [Reportes - Bloque Ingresos](flujos/reportes-bloque-ingresos.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/gastos-operativos` | [Reportes - Bloque Gastos](flujos/reportes-bloque-gastos.md) | 5 | 2/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/honorarios` | [Reportes - Bloque Producción Clínica](flujos/reportes-bloque-produccion-clinica.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/ingresos-periodo` | [Reportes - Bloque Ingresos](flujos/reportes-bloque-ingresos.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/kpis` | [Reportes - Bloque Gestión](flujos/reportes-bloque-gestion.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/reports/nuevos-pacientes` | [Reportes - Bloque Pacientes](flujos/reportes-bloque-pacientes.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/ocupacion-agenda` | [Reportes - Bloque Agenda](flujos/reportes-bloque-agenda.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/pacientes-inactivos` | [Reportes - Bloque Pacientes](flujos/reportes-bloque-pacientes.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/produccion-doctor` | [Reportes - Bloque Producción Clínica](flujos/reportes-bloque-produccion-clinica.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/servicios` | [Reportes - Bloque Ingresos](flujos/reportes-bloque-ingresos.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/tratamientos-en-curso` | [Reportes - Bloque Pacientes](flujos/reportes-bloque-pacientes.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/reports/tratamientos-realizados` | [Reportes - Bloque Producción Clínica](flujos/reportes-bloque-produccion-clinica.md) | 4 | 1/0 | 1 |  |  |  | S |

## Agenda y citas — ola 5 (54)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | GET | `/appointments_availability` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 2 | 0/0 | 0 | Agent_Availability2 |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/appointments_availability_noauth` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 2 | 0/0 | 0 | Agent_Availability2 |  | `SIN_AUTH` `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/appointments/bulk-reassign-doctor` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 9 | 1/2 | 2 | Events |  | `VARIAS_ESCRITURAS` `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | DELETE | `/appointments/delete` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 5 | 0/1 | 0 | Events |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | DELETE | `/appointments/delete_noauth` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 5 | 0/1 | 0 | Events |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/appointments/email-action_noauth` | [Appointment Email Action](flujos/appointment-email-action.md) | 3 | 0/0 | 1 |  |  | `SIN_AUTH` | S |
| sí | — | POST | `/appointments/email-action_noauth` | [Appointment Email Action](flujos/appointment-email-action.md) | 14 | 1/2 | 2 | Events |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | L |
| sí | sí | POST | `/appointments/filter-ids` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 1/0 | 2 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/appointments/reschedule` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 15 | 2/2 | 4 | Events |  | `VARIAS_ESCRITURAS` | L |
| sí | sí | GET | `/appointments/search` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/appointments/update_color` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 5 | 0/1 | 0 | Events |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/appointments/update_status` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 14 | 2/2 | 3 | Events |  | `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` | L |
| sí | sí | POST | `/appointments/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 38 | 7/8 | 2 | Agent_Availability2, Events |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | XL |
| sí | sí | POST | `/appointments/upsert_noauth` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 32 | 6/6 | 2 | Agent_Availability2, Events |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | L |
| sí | sí | DELETE | `/availability_exceptions/delete` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/availability_exceptions/search` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 3 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/availability_exceptions/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | DELETE | `/availability_rules/delete` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/availability_rules/search` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 3 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/availability_rules/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/calendar_color_source/delete` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 6 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/calendar_color_source/search` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/calendar_color_source/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 6 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/calendar_settings/search` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/calendar_settings/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/calendar_status_display/delete` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 6 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/calendar_status_display/search` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/calendar_status_display/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 6 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/calendar_users/search` | [All Calendar Access for Users](flujos/all-calendar-access-for-users.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/calendar_users/upsert` | [All Calendar Access for Users](flujos/all-calendar-access-for-users.md) | 4 | 0/1 | 1 |  |  |  | S |
| sí | sí | DELETE | `/calendarios/delete` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/calendarios/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | DELETE | `/clinicschedules/delete` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 5 | 0/1 | 0 | Events |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/clinicschedules/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 7 | 0/2 | 0 | Events |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | DELETE | `/feriados/delete` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 9 | 1/1 | 0 | Events |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | POST | `/feriados/upsert` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 11 | 2/1 | 0 | Events |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | GET | `/reminders` | [Reminders - workflows](flujos/reminders-workflows.md) | 5 | 1/1 | 1 |  |  | `SQL_INTERPOLADO` | S |
| sí | sí | POST | `/reminders/delete` | [Reminders - workflows](flujos/reminders-workflows.md) | 7 | 1/0 | 2 | Events |  |  | M |
| sí | sí | POST | `/reminders/upsert` | [Reminders - workflows](flujos/reminders-workflows.md) | 8 | 1/0 | 2 | Events |  |  | M |
| sí | sí | GET | `/sticky-notes` | [Sticky Notes — Upsert](flujos/sticky-notes-upsert.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/sticky-notes/delete` | [Sticky Notes — Upsert](flujos/sticky-notes-upsert.md) | 5 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/sticky-notes/upsert` | [Sticky Notes — Upsert](flujos/sticky-notes-upsert.md) | 9 | 0/2 | 3 |  |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/treatment-plans/create` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 15 | 5/1 | 5 |  |  | `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` | L |
| sí | sí | GET | `/treatment-plans/patient` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 4 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` | S |
| sí | sí | GET | `/treatment-plans/sequences/abandon-check` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 7 | 1/0 | 3 |  |  | `SQL_INTERPOLADO` | M |
| sí | sí | POST | `/treatment-plans/sequences/add-session` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | DELETE | `/treatment-plans/sequences/delete` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 11 | 0/4 | 3 |  |  | `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/treatment-plans/sequences/schedule` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 11 | 3/1 | 4 |  |  | `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/treatment-plans/sequences/status` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 7 | 1/1 | 2 |  |  | `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/treatment-plans/sequences/upsert` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 13 | 2/2 | 4 |  |  | `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/treatment-plans/validate-availability` | [Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)](flujos/treatment-sequences-step-schedule-create-appointment-for-treatment-seq-steps.md) | 9 | 1/0 | 3 |  |  | `SQL_INTERPOLADO` | M |
| sí | sí | GET | `/user_cancelled_appointments_count` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/users_appointments` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/users_appointments_noauth` | [All Appointment Workflows](flujos/all-appointment-workflows.md) | 4 | 1/0 | 0 |  |  | `SIN_AUTH` | S |

## Historia clínica y módulos clínicos — ola 6 (92)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | POST | `/aesthetic/consents/reuse` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/aesthetic/consents/sign` | [Aesthetic Record](flujos/aesthetic-record.md) | 7 | 0/1 | 2 |  | Google Drive | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/aesthetic/file` | [Aesthetic Record](flujos/aesthetic-record.md) | 8 | 1/0 | 1 |  | Google Drive | `BINARIO` | M |
| sí | sí | POST | `/aesthetic/notes/add` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/aesthetic/photos/alignment` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/aesthetic/photos/delete` | [Aesthetic Record](flujos/aesthetic-record.md) | 7 | 1/0 | 1 |  | Google Drive |  | M |
| sí | sí | POST | `/aesthetic/photos/upload` | [Aesthetic Record](flujos/aesthetic-record.md) | 7 | 1/0 | 2 |  | Google Drive |  | M |
| sí | sí | GET | `/aesthetic/sessions` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/aesthetic/sessions/close` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/aesthetic/sessions/delete` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/aesthetic/sessions/link_invoice` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/aesthetic/sessions/save` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/aesthetic/sessions/void` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/ai/treatments` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 6 | 1/0 | 2 |  |  | `IA` `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | DELETE | `/alergias/delete` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/alergias/upsert` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 8 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/antecedentes_alergias` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/antecedentes_familiares` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/antecedentes_familiares/delete` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/antecedentes_familiares/upsert` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 8 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/antecedentes_medicamentos` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 2 | 1/0 | 0 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/antecedentes_personales` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/antecedentes_personales/delete` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/antecedentes_personales/upsert` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/api/documents/send` | [Send Document PDF Email](flujos/send-document-pdf-email.md) | 11 | 0/0 | 1 | Validate User Token, Send Email |  |  | M |
| sí | sí | GET | `/api/users/document` | [Documents CRUD](flujos/documents-crud.md) | 5 | 0/0 | 0 | Get or Create Drive Folder | Google Drive | `BINARIO` | S |
| sí | sí | DELETE | `/api/users/document` | [Documents CRUD](flujos/documents-crud.md) | 5 | 0/0 | 0 | Get or Create Drive Folder | Google Drive |  | S |
| sí | sí | GET | `/api/users/documents` | [Documents CRUD](flujos/documents-crud.md) | 5 | 0/0 | 1 | Get or Create Drive Folder | Google Drive |  | S |
| sí | sí | POST | `/api/users/import` | [Documents CRUD](flujos/documents-crud.md) | 5 | 0/0 | 0 | Get or Create Drive Folder | Google Drive |  | S |
| sí | sí | GET | `/filter_users` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 3 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/habitos_paciente` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/habitos_paciente/upsert` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/lab-orders/attachment` | [Lab Orders](flujos/lab-orders.md) | 7 | 1/0 | 2 |  | Google Drive | `BINARIO` | M |
| sí | sí | POST | `/lab-orders/attachments/delete` | [Lab Orders](flujos/lab-orders.md) | 10 | 2/0 | 3 | Attachements CRUD, Events |  |  | M |
| sí | sí | POST | `/lab-orders/attachments/upload` | [Lab Orders](flujos/lab-orders.md) | 10 | 2/0 | 3 | Attachements CRUD, Events |  |  | M |
| sí | sí | POST | `/lab-orders/board` | [Lab Orders](flujos/lab-orders.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/lab-orders/change-stage` | [Lab Orders](flujos/lab-orders.md) | 13 | 3/0 | 1 | Events, Alert Staff Notify, Alert Email Auto-Send, Alert WhatsApp Auto-Send |  |  | M |
| sí | sí | POST | `/lab-orders/delete` | [Lab Orders](flujos/lab-orders.md) | 6 | 0/1 | 1 | Events |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/lab-orders/detail` | [Lab Orders](flujos/lab-orders.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/lab-orders/lab-categories` | [Lab Orders](flujos/lab-orders.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/lab-orders/laboratories` | [Lab Orders](flujos/lab-orders.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/lab-orders/save` | [Lab Orders](flujos/lab-orders.md) | 9 | 2/0 | 1 | Events, Alert Staff Notify |  |  | M |
| sí | sí | POST | `/lab-orders/search` | [Lab Orders](flujos/lab-orders.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/lab-stages` | [Lab Stages](flujos/lab-stages.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/lab-stages/save` | [Lab Stages](flujos/lab-stages.md) | 6 | 1/0 | 1 | Events |  |  | S |
| sí | sí | GET | `/measurement-units` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/measurement-units/delete` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/measurement-units/save` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/medical-instruction-templates` | [Medical Indications](flujos/medical-indications.md) | 5 | 1/0 | 2 |  |  |  | S |
| sí | sí | DELETE | `/medical-instruction-templates/delete` | [Medical Indications](flujos/medical-indications.md) | 5 | 0/1 | 2 |  |  | `SQL_INTERPOLADO` | S |
| sí | sí | POST | `/medical-instruction-templates/upsert` | [Medical Indications](flujos/medical-indications.md) | 4 | 0/1 | 1 |  |  | `SQL_INTERPOLADO` | S |
| sí | sí | DELETE | `/medicamentos/delete` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/medicamentos/upsert` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 8 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/patient_odontograms` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/patient_sessions` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/patient-files` | [Patient Files](flujos/patient-files.md) | 9 | 1/0 | 3 | Get or Create Drive Folder | Google Drive |  | M |
| sí | sí | POST | `/patient-files/annotations/delete` | [Patient Files](flujos/patient-files.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/patient-files/annotations/save` | [Patient Files](flujos/patient-files.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/patient-files/delete` | [Patient Files](flujos/patient-files.md) | 6 | 1/0 | 1 |  | Google Drive |  | S |
| sí | sí | POST | `/patient-files/replace` | [Patient Files](flujos/patient-files.md) | 9 | 0/1 | 3 | Get or Create Drive Folder | Google Drive | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/patient-files/tags` | [Patient Files](flujos/patient-files.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/patient-files/update` | [Patient Files](flujos/patient-files.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/patient-files/upload` | [Patient Files](flujos/patient-files.md) | 9 | 0/1 | 3 | Get or Create Drive Folder | Google Drive | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/patient-medical-instructions` | [Medical Indications](flujos/medical-indications.md) | 5 | 1/0 | 2 |  |  | `SQL_INTERPOLADO` | S |
| sí | sí | DELETE | `/patient-medical-instructions/delete` | [Medical Indications](flujos/medical-indications.md) | 5 | 0/1 | 2 |  |  | `SQL_INTERPOLADO` | S |
| sí | sí | POST | `/patient-medical-instructions/upsert` | [Medical Indications](flujos/medical-indications.md) | 4 | 0/1 | 1 |  |  | `SQL_INTERPOLADO` | S |
| sí | sí | GET | `/patient-prescriptions` | [Prescriptions — Templates & Patient Prescriptions](flujos/prescriptions-templates-patient-prescriptions.md) | 5 | 1/0 | 2 |  |  | `SIN_AUTH` `SQL_INTERPOLADO` | S |
| sí | sí | DELETE | `/patient-prescriptions/delete` | [Prescriptions — Templates & Patient Prescriptions](flujos/prescriptions-templates-patient-prescriptions.md) | 5 | 0/1 | 2 |  |  | `SIN_AUTH` `SQL_INTERPOLADO` | M |
| sí | sí | POST | `/patient-prescriptions/upsert` | [Prescriptions — Templates & Patient Prescriptions](flujos/prescriptions-templates-patient-prescriptions.md) | 6 | 1/2 | 1 |  |  | `SIN_AUTH` `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` | M |
| sí | sí | GET | `/perio/exams` | [Perio Record](flujos/perio-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/perio/exams/amend` | [Perio Record](flujos/perio-record.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/perio/exams/close` | [Perio Record](flujos/perio-record.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/perio/exams/delete` | [Perio Record](flujos/perio-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/perio/exams/link-invoice` | [Perio Record](flujos/perio-record.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/perio/exams/save` | [Perio Record](flujos/perio-record.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/prescription-templates` | [Prescriptions — Templates & Patient Prescriptions](flujos/prescriptions-templates-patient-prescriptions.md) | 5 | 1/0 | 2 |  |  | `SIN_AUTH` `SQL_INTERPOLADO` | S |
| sí | sí | DELETE | `/prescription-templates/delete` | [Prescriptions — Templates & Patient Prescriptions](flujos/prescriptions-templates-patient-prescriptions.md) | 5 | 0/1 | 2 |  |  | `SIN_AUTH` `SQL_INTERPOLADO` | M |
| sí | sí | POST | `/prescription-templates/upsert` | [Prescriptions — Templates & Patient Prescriptions](flujos/prescriptions-templates-patient-prescriptions.md) | 5 | 1/1 | 1 |  |  | `SIN_AUTH` `SQL_INTERPOLADO` | S |
| sí | sí | GET | `/services/aesthetic-config` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/services/aesthetic-config/save` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/services/consent-templates` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/services/consent-templates/save` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | POST | `/services/unit/save` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/services/units` | [Aesthetic Record](flujos/aesthetic-record.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/sesiones/attachment` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 4 | 1/0 | 0 |  | Google Drive | `BINARIO` | S |
| sí | sí | GET | `/sesiones/attachments-by-patient` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/sesiones/delete` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | — | GET | `/sesiones/details` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/sesiones/upsert` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 40 | 6/4 | 9 | Create Bulk Notification, Attachements CRUD, gHBp4yAZJt5TlJbJ |  | `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | XL |
| sí | sí | POST | `/upsert_odontogram` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 7 | 1/1 | 2 | Attachements CRUD |  | `ULTIMO_NODO_PRIMERO` | M |
| sí | — | GET | `/user/antecedentes_familiares` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 4 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | — | GET | `/user/antecedentes_personales` | [Clinic History Workflows](flujos/clinic-history-workflows.md) | 4 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |

## Ventas, facturación, pagos y caja — ola 7 (81)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | GET | `/all_invoices` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/all_orders` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/all_payments` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/api/invoice/print` | [Print Invoice PDF Endpoint](flujos/print-invoice-pdf-endpoint.md) | 6 | 0/0 | 0 | Print Invoice PDF |  | `BINARIO` | S |
| sí | — | POST | `/api/invoice/send` | [Send Invoice PDF Email](flujos/send-invoice-pdf-email.md) | 15 | 0/0 | 0 | Validate User Token, Print Invoice PDF, Send Email |  |  | M |
| sí | sí | GET | `/api/payment/print` | [Print Payment PDF Endpoint](flujos/print-payment-pdf-endpoint.md) | 5 | 0/0 | 0 | Print Payment PDF |  | `BINARIO` | S |
| sí | — | POST | `/api/payment/send` | [Send Payment PDF Email](flujos/send-payment-pdf-email.md) | 15 | 0/0 | 0 | Validate User Token, Print Payment PDF, Send Email |  |  | M |
| sí | sí | GET | `/api/quote/print` | [Get Quote PDF](flujos/get-quote-pdf.md) | 6 | 0/0 | 0 | Print Quote PDF |  | `BINARIO` | S |
| sí | — | POST | `/api/quote/send` | [Send Quote PDF Email](flujos/send-quote-pdf-email.md) | 15 | 0/0 | 0 | Validate User Token, Print Quote PDF, Send Email |  |  | M |
| sí | sí | POST | `/appointments/link_invoice` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 0/1 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/cash_points/delete` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/cash_points/search` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 3 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/cash_points/status` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/cash_points/upsert` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/cash-session/active` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 3 | 0/0 | 0 | Is Cash session active workflow |  |  | S |
| sí | sí | POST | `/cash-session/close` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 15 | 3/2 | 2 | Attachements CRUD |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | GET | `/cash-session/close/print` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 8 | 1/0 | 0 | Build PDF |  | `BINARIO` | S |
| sí | — | GET | `/cash-session/day-rates` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/cash-session/declare` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/cash-session/details` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/cash-session/movements` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/cash-session/open` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 10 | 2/0 | 2 | Is Cash session active workflow |  | `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | GET | `/cash-session/open/print` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 8 | 1/0 | 0 | Build PDF |  | `BINARIO` | S |
| sí | sí | GET | `/cash-session/prefill` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/cash-session/print` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 8 | 1/0 | 0 | Build PDF |  | `BINARIO` | S |
| sí | sí | GET | `/cash-session/search` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | — | GET | `/cash-session/totales` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 3 | 1/0 | 1 |  |  | `SIN_AUTH` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/cotizaciones` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/cotizaciones-history` | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/credit_note/undo` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 0/1 | 0 |  |  |  | S |
| sí | sí | GET | `/invoice_allocations` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/invoice_items` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/invoice_payments` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/invoice/items/edit-with-reallocation` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 19 | 6/3 | 2 |  |  | `VARIAS_ESCRITURAS` `ULTIMO_NODO_PRIMERO` `BUCLE` | L |
| sí | sí | POST | `/invoice/payment` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 8 | 0/1 | 1 | Payment |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | M |
| sí | sí | POST | `/invoice/payment-state/set` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 8 | 1/1 | 0 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/invoice/undo` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 10 | 0/7 | 0 |  |  | `VARIAS_ESCRITURAS` | L |
| sí | sí | POST | `/invoices/confirm` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 6 | 1/1 | 0 |  |  |  | S |
| sí | sí | POST | `/invoices/items/delete` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 9 | 3/1 | 1 |  |  |  | M |
| sí | sí | POST | `/invoices/items/upsert` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 10 | 3/1 | 1 |  |  |  | M |
| sí | sí | POST | `/invoices/upsert` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 19 | 4/4 | 2 |  |  | `VARIAS_ESCRITURAS` `ULTIMO_NODO_TODOS` `BUCLE` | L |
| sí | sí | GET | `/metodospago/all` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 4 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | DELETE | `/metodospago/delete` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/metodospago/upsert` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 8 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/misc_categories` | [Miscellaneous](flujos/miscellaneous.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | DELETE | `/misc_categories/delete` | [Miscellaneous](flujos/miscellaneous.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/misc_categories/upsert` | [Miscellaneous](flujos/miscellaneous.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/misc_transactions` | [Miscellaneous](flujos/miscellaneous.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/misc_transactions/delete` | [Miscellaneous](flujos/miscellaneous.md) | 7 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/misc_transactions/upsert` | [Miscellaneous](flujos/miscellaneous.md) | 12 | 3/1 | 1 | Is Cash session active workflow |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/order_invoices` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/order_items` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/order_payments` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/order/invoice` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 5 | 0/0 | 0 | Billing |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/payment_allocations` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/payment/edit-with-reallocation` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 23 | 4/3 | 4 | Is Cash session active workflow |  | `VARIAS_ESCRITURAS` `BUCLE` | L |
| sí | sí | POST | `/payment/undo` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 6 | 0/3 | 0 |  |  | `VARIAS_ESCRITURAS` | M |
| sí | sí | POST | `/payments/edit` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 16 | 4/2 | 0 | Is Cash session active workflow |  | `VARIAS_ESCRITURAS` | M |
| sí | sí | GET | `/print-templates` | [ALL print-templates](flujos/all-print-templates.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/print-templates/delete` | [ALL print-templates](flujos/all-print-templates.md) | 4 | 0/1 | 1 |  |  | `SQL_INTERPOLADO` | S |
| sí | sí | POST | `/print-templates/upsert` | [ALL print-templates](flujos/all-print-templates.md) | 4 | 0/1 | 1 |  |  |  | S |
| sí | sí | GET | `/quote_appointments` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/quote_clinic_sessions` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/quote_invoices` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/quote_items` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/quote_orders` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/quote_payments` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/quote/confirm` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 4 | 0/0 | 0 | Quote Confirmation or Rejection |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | DELETE | `/quote/delete` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | — | POST | `/quote/lines/complete` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 4 | 0/0 | 0 | Schedule or Complete Order Service |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | DELETE | `/quote/lines/delete` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 6 | 1/1 | 0 |  |  | `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/quote/lines/schedule` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 4 | 0/0 | 0 | Schedule or Complete Order Service |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/quote/lines/upsert` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 7 | 2/1 | 0 |  |  | `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/quote/reject` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 4 | 0/0 | 0 | Quote Confirmation or Rejection |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/quote/undo` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 0/1 | 0 |  |  |  | S |
| sí | sí | GET | `/quotes` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 1/0 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | — | GET | `/quotes/get` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/quotes/upsert` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 19 | 4/3 | 6 |  |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | L |
| sí | sí | POST | `/sesiones_clinicas/link_invoice` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 0/1 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | POST | `/sesiones/link_invoice` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 3 | 0/1 | 1 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/user_credit` | [All Sales Quote endpoints](flujos/all-sales-quote-endpoints.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |

## Alertas y notificaciones (incluye jobs) — ola 8 (35)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | GET | `/alert_categories` | [Alert Categories CRUD](flujos/alert-categories-crud.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_TODOS` | S |
| sí | sí | GET | `/alert_category` | [Alert Categories CRUD](flujos/alert-categories-crud.md) | 2 | 1/0 | 0 |  |  | `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | POST | `/alert_category` | [Alert Categories CRUD](flujos/alert-categories-crud.md) | 4 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | DELETE | `/alert_category` | [Alert Categories CRUD](flujos/alert-categories-crud.md) | 2 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO` | S |
| sí | sí | GET | `/global-notification-settings` | [Notifications CRUD](flujos/notifications-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/global-notification-settings` | [Notifications CRUD](flujos/notifications-crud.md) | 5 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/notification-categories` | [Notifications CRUD](flujos/notifications-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/notification-platforms` | [Notifications CRUD](flujos/notifications-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/notifications` | [Doctor/Secretary Notification](flujos/doctor-secretary-notification.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/notifications/status` | [Doctor/Secretary Notification](flujos/doctor-secretary-notification.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/system/alert-actions` | [Alert Instances](flujos/alert-instances.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/system/alert-config` | [Alert Configurations](flujos/alert-configurations.md) | 5 | 1/1 | 1 |  |  |  | S |
| sí | sí | GET | `/system/alert-config` | [Alert Configurations](flujos/alert-configurations.md) | 4 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/system/alert-execution-history` | [Alert Instances](flujos/alert-instances.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/system/alert-instances` | [Alert Instances](flujos/alert-instances.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/system/alert-instances/call-register` | [Alert Instances](flujos/alert-instances.md) | 6 | 2/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/system/alert-instances/complete` | [Alert Instances](flujos/alert-instances.md) | 6 | 2/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/system/alert-instances/ignore` | [Alert Instances](flujos/alert-instances.md) | 6 | 2/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/system/alert-instances/notes` | [Alert Instances](flujos/alert-instances.md) | 6 | 2/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/system/alert-instances/send-email` | [Alert Instances](flujos/alert-instances.md) | 14 | 3/2 | 1 | Send Email to User |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `BUCLE` | L |
| sí | sí | POST | `/system/alert-instances/send-sms` | [Alert Instances](flujos/alert-instances.md) | 12 | 2/1 | 1 | Send Email to User |  | `ESCRITURA_IGNORA_ERROR` `BUCLE` | M |
| sí | sí | POST | `/system/alert-instances/send-whatsapp` | [Alert Instances](flujos/alert-instances.md) | 1 | 0/0 | 0 |  |  |  | S |
| sí | sí | POST | `/system/alert-instances/snooze` | [Alert Instances](flujos/alert-instances.md) | 6 | 2/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/system/alert-rule` | [Alert Rules](flujos/alert-rules.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/system/alert-rules` | [Alert Rules](flujos/alert-rules.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/system/alert-rules` | [Alert Rules](flujos/alert-rules.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | DELETE | `/system/alert-rules` | [Alert Rules](flujos/alert-rules.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/system/alert-rules/test` | [Alert Rules](flujos/alert-rules.md) | 8 | 2/1 | 1 |  |  | `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` `BUCLE` | M |
| sí | sí | POST | `/system/alert-scheduler` | [Alert Instances](flujos/alert-instances.md) | 3 | 0/0 | 0 | Alert Scheduler |  |  | S |
| sí | sí | GET | `/system/alert-statistics` | [Alert Instances](flujos/alert-instances.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/system/tables` | [Alert Rules](flujos/alert-rules.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/user-communication-preferences` | [Notifications CRUD](flujos/notifications-crud.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/user-communication-preferences` | [Notifications CRUD](flujos/notifications-crud.md) | 5 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | GET | `/user-communication-preferences/by-email` | [Notifications CRUD](flujos/notifications-crud.md) | 8 | 2/0 | 2 |  |  |  | S |
| sí | sí | GET | `/user-communication-preferences/by-id` | [Notifications CRUD](flujos/notifications-crud.md) | 4 | 1/0 | 0 |  |  |  | S |

## Nóminas — ola 9 (56)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | — | GET | `/payroll/adjustments/by-entry` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/adjustments/delete` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 5 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/adjustments/upsert` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 6 | 1/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/ausencias/all` | [Nóminas - Licencias y Ausencias](flujos/nominas-licencias-y-ausencias.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/payroll/ausencias/by-employee` | [Nóminas - Licencias y Ausencias](flujos/nominas-licencias-y-ausencias.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/ausencias/delete` | [Nóminas - Licencias y Ausencias](flujos/nominas-licencias-y-ausencias.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/ausencias/upsert` | [Nóminas - Licencias y Ausencias](flujos/nominas-licencias-y-ausencias.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/calendar` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/calendar/delete-event` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/calendar/upsert-event` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/categories` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/categories/delete` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/categories/upsert` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 5 | 0/1 | 1 |  |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/concepts` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/concepts/delete` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/concepts/upsert` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/contracts` | [Nóminas - Contratos Honorarios](flujos/nominas-contratos-honorarios.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/payroll/contracts/by-doctor` | [Nóminas - Contratos Honorarios](flujos/nominas-contratos-honorarios.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/contracts/delete` | [Nóminas - Contratos Honorarios](flujos/nominas-contratos-honorarios.md) | 4 | 0/1 | 0 |  |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/contracts/upsert` | [Nóminas - Contratos Honorarios](flujos/nominas-contratos-honorarios.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/dashboard` | [Nóminas - Dashboard](flujos/nominas-dashboard.md) | 7 | 2/0 | 2 |  |  |  | S |
| sí | — | GET | `/payroll/documents/by-period` | [Nóminas - Documentos](flujos/nominas-documentos.md) | 3 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/documents/upsert` | [Nóminas - Documentos](flujos/nominas-documentos.md) | 4 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/entries/by-employee` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/payroll/entries/by-period` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/payroll/entries/detail` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/entries/update` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 6 | 1/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| no | — | GET | `/payroll/honorarios` | [Nóminas - Honorarios Profesionales](flujos/nominas-honorarios-profesionales.md) | 4 | 1/0 | 0 |  |  |  | S |
| no | — | POST | `/payroll/honorarios/authorize-payment` | [Nóminas - Honorarios Profesionales](flujos/nominas-honorarios-profesionales.md) | 3 | 0/1 | 0 |  |  | `SIN_AUTH` | S |
| no | — | POST | `/payroll/honorarios/delete` | [Nóminas - Honorarios Profesionales](flujos/nominas-honorarios-profesionales.md) | 3 | 0/1 | 0 |  |  | `SIN_AUTH` | S |
| no | — | POST | `/payroll/honorarios/generate-order` | [Nóminas - Honorarios Profesionales](flujos/nominas-honorarios-profesionales.md) | 3 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| no | — | POST | `/payroll/honorarios/mark-paid` | [Nóminas - Honorarios Profesionales](flujos/nominas-honorarios-profesionales.md) | 3 | 0/1 | 0 |  |  | `SIN_AUTH` | S |
| no | — | POST | `/payroll/honorarios/reject` | [Nóminas - Honorarios Profesionales](flujos/nominas-honorarios-profesionales.md) | 3 | 0/1 | 0 |  |  | `SIN_AUTH` | S |
| no | — | POST | `/payroll/honorarios/upsert` | [Nóminas - Honorarios Profesionales](flujos/nominas-honorarios-profesionales.md) | 4 | 0/1 | 1 |  |  | `SIN_AUTH` | S |
| no | — | POST | `/payroll/honorarios/validate-invoice` | [Nóminas - Honorarios Profesionales](flujos/nominas-honorarios-profesionales.md) | 4 | 0/1 | 1 |  |  | `SIN_AUTH` | S |
| sí | — | POST | `/payroll/novedades/bulk-upsert` | [Nóminas - Novedades](flujos/nominas-novedades.md) | 6 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | GET | `/payroll/novedades/by-period` | [Nóminas - Novedades](flujos/nominas-novedades.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/novedades/delete` | [Nóminas - Novedades](flujos/nominas-novedades.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/novedades/upsert` | [Nóminas - Novedades](flujos/nominas-novedades.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/periods` | [Nóminas - Períodos](flujos/nominas-periodos.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/periods/approve` | [Nóminas - Períodos](flujos/nominas-periodos.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/periods/calculate` | [Nóminas - Períodos](flujos/nominas-periodos.md) | 15 | 7/2 | 3 |  |  | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | L |
| sí | — | POST | `/payroll/periods/close` | [Nóminas - Períodos](flujos/nominas-periodos.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/periods/create` | [Nóminas - Períodos](flujos/nominas-periodos.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/periods/detail` | [Nóminas - Períodos](flujos/nominas-periodos.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/periods/mark-paid` | [Nóminas - Períodos](flujos/nominas-periodos.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/periods/reopen` | [Nóminas - Períodos](flujos/nominas-periodos.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/session-assignments` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/session-assignments/toggle` | [Nóminas - Entradas, Sesiones y Ajustes](flujos/nominas-entradas-sesiones-y-ajustes.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | GET | `/payroll/settings` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | — | POST | `/payroll/settings/update` | [Nóminas - Configuración y Catálogos](flujos/nominas-configuracion-y-catalogos.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | — | GET | `/payroll/vacation-balance` | [Nóminas - Licencias y Ausencias](flujos/nominas-licencias-y-ausencias.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/payroll/worklog/by-employee` | [Nóminas - Parte de trabajo](flujos/nominas-parte-de-trabajo.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | POST | `/payroll/worklog/delete` | [Nóminas - Parte de trabajo](flujos/nominas-parte-de-trabajo.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/worklog/prepopulate` | [Nóminas - Parte de trabajo](flujos/nominas-parte-de-trabajo.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | — | POST | `/payroll/worklog/upsert` | [Nóminas - Parte de trabajo](flujos/nominas-parte-de-trabajo.md) | 5 | 0/1 | 1 |  |  | `ESCRITURA_IGNORA_ERROR` | S |

## Portal del paciente y endpoints públicos — ola 9 (23)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | POST | `/api/auth/patient/identify` | [Patient Portal — Public Clinic Info](flujos/patient-portal-public-clinic-info.md) | 5 | 1/0 | 2 |  |  | `SIN_AUTH` | S |
| sí | sí | POST | `/api/auth/patient/register` | [Patient Portal — Public Clinic Info](flujos/patient-portal-public-clinic-info.md) | 15 | 0/4 | 6 |  | Gmail | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | L |
| sí | sí | POST | `/api/auth/patient/send-code` | [Patient Portal — Public Clinic Info](flujos/patient-portal-public-clinic-info.md) | 10 | 1/1 | 4 |  | Gmail | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/api/auth/patient/verify-code` | [Patient Portal — Public Clinic Info](flujos/patient-portal-public-clinic-info.md) | 13 | 1/3 | 5 |  |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | L |
| sí | sí | POST | `/api/public/appointment-notify` | [Patient Portal — Public Clinic Info](flujos/patient-portal-public-clinic-info.md) | 8 | 1/0 | 3 |  | Gmail | `SIN_AUTH` | M |
| sí | sí | GET | `/api/public/clinic` | [Patient Portal — Public Clinic Info](flujos/patient-portal-public-clinic-info.md) | 4 | 1/0 | 1 |  |  | `SIN_AUTH` | S |
| sí | — | POST | `/api/public/patient-email-bounce` | [Patient Portal — Public Clinic Info](flujos/patient-portal-public-clinic-info.md) | 6 | 0/2 | 2 |  |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | DELETE | `/catalogoservicios/delete` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/catalogoservicios/upsert` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/clinic/patient-portal-config` | [Patient Portal — Public Clinic Info](flujos/patient-portal-public-clinic-info.md) | 5 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/service` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | POST | `/services` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | sí | GET | `/services` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 5 | 1/0 | 1 |  |  |  | S |
| sí | sí | GET | `/services_noauth` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 5 | 1/0 | 1 |  |  | `SIN_AUTH` | S |
| sí | sí | POST | `/services/bookable-online` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 5 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/services/image` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 8 | 1/0 | 1 |  | Google Drive | `SIN_AUTH` `BINARIO` | M |
| sí | sí | POST | `/services/image/delete` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 8 | 1/1 | 2 |  | Google Drive | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/services/image/upload` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 9 | 1/1 | 2 |  | Google Drive | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/services/lab-work` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 5 | 0/1 | 2 |  |  | `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | GET | `/services/steps` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 4 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/services/steps_noauth` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 4 | 1/0 | 0 |  |  | `SIN_AUTH` | S |
| sí | sí | DELETE | `/services/steps/delete` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 4 | 0/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |
| sí | sí | POST | `/services/steps/upsert` | [Patient Portal — Public Bookable Services](flujos/patient-portal-public-bookable-services.md) | 6 | 1/1 | 0 |  |  | `ESCRITURA_IGNORA_ERROR` | S |

## Integraciones externas (API _external, WhatsApp) — ola 10 (31)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | — | POST | `/agent-tools/cancel-appointment` | [Whats App](flujos/whats-app.md) | 11 | 2/1 | 2 |  |  | `SIN_AUTH` | M |
| sí | — | POST | `/agent-tools/check-availability` | [Whats App](flujos/whats-app.md) | 17 | 5/0 | 3 | Agent_Availability2 |  | `SIN_AUTH` | M |
| sí | — | POST | `/agent-tools/create-appointment` | [Whats App](flujos/whats-app.md) | 18 | 5/1 | 4 | Agent_Availability2, Create Bulk Notification |  | `SIN_AUTH` | L |
| sí | — | POST | `/agent-tools/get-account-status` | [Whats App](flujos/whats-app.md) | 10 | 4/0 | 2 |  |  | `SIN_AUTH` | M |
| sí | — | POST | `/agent-tools/get-upcoming-appointments` | [Whats App](flujos/whats-app.md) | 7 | 2/0 | 1 |  |  | `SIN_AUTH` | S |
| sí | — | POST | `/agent-tools/handoff` | [Whats App](flujos/whats-app.md) | 9 | 0/1 | 2 | Create Bulk Notification |  | `SIN_AUTH` | M |
| sí | — | POST | `/agent-tools/order-abandon` | [WhatsApp - Order Agent](flujos/whatsapp-order-agent.md) | 7 | 1/0 | 2 |  |  | `SIN_AUTH` | S |
| sí | — | POST | `/agent-tools/order-answer` | [WhatsApp - Order Agent](flujos/whatsapp-order-agent.md) | 14 | 1/0 | 4 | WhatsApp - Study Order Intake |  | `SIN_AUTH` `HTTP_A_N8N` | M |
| sí | — | POST | `/agent-tools/order-confirm-and-book` | [WhatsApp - Order Agent](flujos/whatsapp-order-agent.md) | 48 | 3/13 | 15 | Events |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | XL |
| sí | — | POST | `/agent-tools/order-get-intake` | [WhatsApp - Order Agent](flujos/whatsapp-order-agent.md) | 7 | 1/0 | 2 |  |  | `SIN_AUTH` | S |
| sí | — | POST | `/agent-tools/order-handoff` | [WhatsApp - Order Agent](flujos/whatsapp-order-agent.md) | 18 | 1/3 | 5 |  |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `HTTP_A_N8N` | L |
| sí | — | POST | `/agent-tools/order-list-sedes` | [WhatsApp - Order Agent](flujos/whatsapp-order-agent.md) | 10 | 1/1 | 3 |  |  | `SIN_AUTH` | M |
| sí | — | POST | `/agent-tools/order-list-slots` | [WhatsApp - Order Agent](flujos/whatsapp-order-agent.md) | 12 | 2/1 | 4 |  |  | `SIN_AUTH` | M |
| sí | — | POST | `/agent-tools/register-patient` | [Whats App](flujos/whats-app.md) | 10 | 1/2 | 2 |  |  | `SIN_AUTH` `VARIAS_ESCRITURAS` | M |
| sí | — | POST | `/agent-tools/update-appointment` | [Whats App](flujos/whats-app.md) | 20 | 4/1 | 4 | Agent_Availability2 |  | `SIN_AUTH` | L |
| sí | — | POST | `/appointments_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 18 | 2/2 | 5 | Events |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | L |
| sí | — | GET | `/appointments/availability_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 10 | 1/1 | 2 |  |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | POST | `/appointments/cancel_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 12 | 0/2 | 3 | Events |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | POST | `/appointments/confirm_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 12 | 0/2 | 3 | Events |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | POST | `/appointments/reschedule_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 18 | 2/2 | 5 | Events |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | L |
| sí | — | GET | `/doctors_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 10 | 1/1 | 2 |  |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | POST | `/patients_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 10 | 0/2 | 2 |  |  | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | GET | `/patients/search_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 10 | 1/1 | 2 |  |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | M |
| sí | sí | POST | `/patients/send_whatsapp_template` | [Whats App](flujos/whats-app.md) | 34 | 6/1 | 8 |  | YCloud, api.ycloud.com |  | L |
| sí | sí | GET | `/patients/whatsapp-conversation` | [Patient WhatsApp Conversation](flujos/patient-whatsapp-conversation.md) | 6 | 1/0 | 0 |  |  |  | S |
| sí | — | GET | `/sedes_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 9 | 1/1 | 2 |  |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | GET | `/services_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 9 | 1/1 | 2 |  |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | GET | `/users_appointments_external` | [Laborarte - Brackets Up · services_external](flujos/laborarte-brackets-up-services-external.md) | 10 | 1/1 | 2 |  |  | `SIN_AUTH` `ESCRITURA_IGNORA_ERROR` | M |
| sí | — | POST | `/wa-message-received` | [Whats App](flujos/whats-app.md) | 78 | 10/14 | 11 |  | YCloud, URL dinámica | `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `HTTP_A_N8N` `IA` | XL |
| sí | — | POST | `/wa-message-sent` | [Whats App](flujos/whats-app.md) | 14 | 1/3 | 2 |  | URL dinámica | `SIN_AUTH` `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `IA` | L |
| sí | sí | GET | `/whatsapp-templates` | [Whats App](flujos/whats-app.md) | 4 | 0/0 | 1 |  | YCloud |  | S |

## Importaciones de datos — ola 10 (3)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | sí | POST | `/api/invoice/import` | [Import invoice file](flujos/import-invoice-file.md) | 22 | 3/2 | 3 | Extract invoice info, Create imported invoice |  | `VARIAS_ESCRITURAS` `BUCLE` | L |
| sí | — | POST | `/create-payments-import` | [14 · Asignar Pagos a Facturas de Proveedores (Odontosys)](flujos/14-asignar-pagos-a-facturas-de-proveedores-odontosys.md) | 32 | 9/0 | 5 | Send Email to User |  | `SIN_AUTH` `ULTIMO_NODO_TODOS` `BUCLE` | L |
| sí | sí | POST | `/system/data-import` | [Import Data General](flujos/import-data-general.md) | 15 | 0/0 | 3 | Import Patients, Import Services, Import Quotes, Import Invoices, Import Payments, Import Appointments, Import Clinical Sessions, Import Mutual Societies |  | `SIN_AUTH` `BUCLE` | L |

## Agentes conversacionales (LLM) — ola 11 (4)

| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sí | — | POST | `/9a601bd6-bb91-4cab-b8d4-aecb7c0feb30` | [Invoke IA · Asistente del sitio web](flujos/invoke-ia-asistente-del-sitio-web.md) | 7 | 0/0 | 1 |  | Gmail | `SIN_AUTH` | M |
| sí | — | POST | `/api/chat/message` | [Main 2](flujos/main-2.md) | 75 | 3/2 | 7 | Get User Data, Agent_New_User_Onboarding, Agent_Waiting_Attendant, Agent_Research, Agent_Gmail, Agent_Calendar, Agent_Note_Taking, Agent_Reminders, Agent_Make_Call, Agent_Get_Contacts, Agent_Services, Quotes Manager, Anamnesis Agent, Agent_Medicines, Agent_Padecimientos, Agent_SendCommunication_To_Users, Odontogram Clinic Session, Agent_Appointments, Agent_Financial_Query, Agent_Payment_Registration, Agent_Cashier, Agent_Dashboard, Agent_Patient_Portal, Agent_InvokeIA_Help | WhatsApp Cloud, Telegram, URL dinámica, Evolution API (WhatsApp) | `VARIAS_ESCRITURAS` `IA` | XL |
| sí | — | POST | `/c77d28c6-cbf5-40a8-ad3c-63a391452acc` | [Invoke IA · Asistente del sitio web](flujos/invoke-ia-asistente-del-sitio-web.md) | 11 | 0/0 | 2 |  |  | `SIN_AUTH` `IA` | L |
| sí | — | POST | `/elevenlabs` | [Agent_Make_Call](flujos/agent-make-call.md) | 5 | 0/0 | 0 |  | Airtable | `SIN_AUTH` | S |

## Disparadores que no son webhooks (28)

| Activo | Tipo | Workflow | Nodo | Pasos | SQL lee/escribe | Externos | Flags | Compl. |
|---|---|---|---|---|---|---|---|---|
| sí | chat | [Main 2](flujos/main-2.md) | When chat message received | 75 | 3/2 | WhatsApp Cloud, Telegram, URL dinámica, Evolution API (WhatsApp) | `VARIAS_ESCRITURAS` `IA` | XL |
| no | chat | [Reporting](flujos/reporting.md) | Chat Trigger Reportes | 1 | 0/0 |  | `IA` | S |
| sí | cron | [Alert Clean Logs Scheduler](flujos/alert-clean-logs-scheduler.md) | Everyday | 7 | 1/3 |  | `VARIAS_ESCRITURAS` | M |
| sí | cron | [Alert Instances](flujos/alert-instances.md) | Every 5 minutes | 9 | 2/0 |  | `BUCLE` | M |
| sí | cron | [All Appointment Workflows](flujos/all-appointment-workflows.md) | Every hour | 6 | 2/1 | Google Calendar |  | S |
| sí | cron | [All Appointment Workflows](flujos/all-appointment-workflows.md) | Schedule Trigger1 | 8 | 2/1 | Google Calendar | `ESCRITURA_IGNORA_ERROR` `BUCLE` | M |
| sí | cron | [BROU USD-UYU Exchange Rate (Gemini AI)](flujos/brou-usd-uyu-exchange-rate-gemini-ai.md) | Everyday @ 7:50 AM | 5 | 1/0 | www.brou.com.uy | `IA` | M |
| sí | cron | [Clean logs schedule](flujos/clean-logs-schedule.md) | Everyday | 10 | 1/6 |  | `VARIAS_ESCRITURAS` | M |
| no | cron | [Cron_Appointment_Reminders](flujos/cron-appointment-reminders.md) | Every Hour | 3 | 0/0 |  | `HTTP_A_N8N` | S |
| no | cron | [Cron_Morning_Briefing](flujos/cron-morning-briefing.md) | Daily 8AM | 1 | 0/0 |  |  | S |
| no | cron | [Cron_Proactive_Alerts](flujos/cron-proactive-alerts.md) | Every Hour | 3 | 0/0 |  | `HTTP_A_N8N` | S |
| sí | cron | [Reminders - workflows](flujos/reminders-workflows.md) | Every 1 minute | 7 | 1/2 |  | `VARIAS_ESCRITURAS` | M |
| sí | cron | [Reminders - workflows](flujos/reminders-workflows.md) | Every day at 03:15 | 2 | 0/1 |  |  | S |
| sí | cron | [Sync Github Repository](flujos/sync-github-repository.md) | Sync Everyday @ 6:00 AM | 15 | 0/0 | api.github.com |  | M |
| sí | cron | [Whats App](flujos/whats-app.md) | Schedule Trigger | 15 | 3/3 | YCloud | `VARIAS_ESCRITURAS` `IA` `BUCLE` | L |
| sí | cron | [Whats App](flujos/whats-app.md) | Handoff Auto-Return Trigger | 2 | 0/1 |  |  | S |
| sí | gmail | [Main 2](flujos/main-2.md) | Gmail Trigger | 75 | 3/2 | WhatsApp Cloud, Telegram, URL dinámica, Evolution API (WhatsApp) | `VARIAS_ESCRITURAS` `IA` | XL |
| sí | manual | [14 · Asignar Pagos a Facturas de Proveedores (Odontosys)](flujos/14-asignar-pagos-a-facturas-de-proveedores-odontosys.md) | Clic to Import Manually | 10 | 1/2 | Google Sheets | `VARIAS_ESCRITURAS` | L |
| no | manual | [Fix Import History](flujos/fix-import-history.md) | When clicking ‘Execute workflow’ | 8 | 1/0 | Google Sheets |  | M |
| no | manual | [Import Pagos Pacientes (Odontosys)](flujos/import-pagos-pacientes-odontosys.md) | Clic to Import Manually | 11 | 0/1 | Google Sheets | `ESCRITURA_IGNORA_ERROR` | M |
| no | manual | [Import Tratamientos Pacientes (Odontosys)](flujos/import-tratamientos-pacientes-odontosys.md) | Clic to Import Manually | 6 | 0/2 | Google Sheets | `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` | M |
| no | manual | [Importar - Sesiones clínicas (upsert)](flujos/importar-sesiones-clinicas-upsert.md) | Inicio Manual | 5 | 0/2 |  | `VARIAS_ESCRITURAS` | M |
| no | manual | [Importar desde Odontosys - All flows](flujos/importar-desde-odontosys-all-flows.md) | Clic to Import Manually | 1 | 0/0 |  |  | S |
| no | manual | [Importar facturas proveedores](flujos/importar-facturas-proveedores.md) | When clicking ‘Execute workflow’ | 3 | 0/0 | Google Sheets |  | S |
| no | manual | [Importar Historia Clínica (Odontosys)](flujos/importar-historia-clinica-odontosys.md) | Clic to Import Manually | 9 | 0/1 | Google Sheets | `ESCRITURA_IGNORA_ERROR` | M |
| sí | postgres | [All Appointment Workflows](flujos/all-appointment-workflows.md) | Postgres Trigger1 | 13 | 3/1 | Google Calendar |  | M |
| sí | telegram | [Main 2](flujos/main-2.md) | Telegram Trigger | 75 | 3/2 | WhatsApp Cloud, Telegram, URL dinámica, Evolution API (WhatsApp) | `VARIAS_ESCRITURAS` `IA` | XL |
| sí | whatsapp | [Main 2](flujos/main-2.md) | WhatsApp Trigger | 75 | 3/2 | WhatsApp Cloud, Telegram, URL dinámica, Evolution API (WhatsApp) | `VARIAS_ESCRITURAS` `IA` | XL |
