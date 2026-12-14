# Columnas de fecha sin zona (`timestamp without time zone`)

Generado por `pnpm migration:dates` (`scripts/migration/classify-date-columns.py`). **No editar a mano.**
Es la **propuesta** de convención de cada columna para `apps/api/src/invokeia/core/dates/legacy_columns.py`
([doc 12 §3](../12-modelo-de-fechas.md)); cada módulo la confirma antes de migrarse.

Zona de referencia: `America/Montevideo`. Horario de clínica para leer la muestra: 8:00–20:00 local.
La muestra es solo la distribución por hora del día de hasta 5000 filas: no se leen valores.

**168 columnas** · local: 18 · mixed: 46 · revisar: 26 · utc: 78
 · confianza alta: 93 · baja: 45 · media: 30

| Convención | Qué guarda | Al leer | Al escribir |
| --- | --- | --- | --- |
| `local` | Hora de la clínica | `replace(tzinfo=zona)` | `astimezone(zona)` sin zona |
| `utc` | Hora UTC (`now()` con la sesión en UTC) | `replace(tzinfo=UTC)` | `astimezone(UTC)` sin zona |
| `mixed` | Las dos según quién escribió (error de datos de hoy) | con `assume` | con `assume` |
| `civil` | Una fecha a las 00:00 | `date` | `date` a las 00:00 |

## Resumen por tabla

| Tabla | Columna | Propuesta | Confianza | Escritores activos | Muestra (n · %00:00 · horario local / UTC) | Motivo |
| --- | --- | --- | --- | --- | --- | --- |
| abandonment_alerts | resolved_at | `revisar` | baja | — | — | nadie la escribe hoy (solo workflows inactivos o nada) |
| abandonment_alerts | triggered_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| aesthetic_consent_signatures | signed_at | `utc` | alta | function:utc | 11 · 0% | todos los escritores conocidos dejan utc |
| aesthetic_consents | signed_at | `utc` | alta | function:utc | — | todos los escritores conocidos dejan utc |
| aesthetic_marks | created_at | `mixed` (lee local) | baja | function:utc | 560 · 0% · 100% / 77% | los escritores conocidos dejan utc pero la muestra parece local |
| aesthetic_photos | created_at | `utc` | alta | default:utc | 7 · 0% | todos los escritores conocidos dejan utc |
| aesthetic_photos | taken_at | `utc` | alta | function:utc | 7 · 0% | todos los escritores conocidos dejan utc |
| aesthetic_service_consents | template_updated_at | `revisar` | baja | function:other | 7 · 0% | solo valores de la app (formato desconocido); sin muestra concluyente |
| aesthetic_session_events | at | `mixed` (lee local) | baja | default:utc | 361 · 0% · 100% / 81% | los escritores conocidos dejan utc pero la muestra parece local |
| aesthetic_session_notes | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| aesthetic_sessions | closed_at | `mixed` (lee local) | baja | function:utc | 111 · 0% · 100% / 84% | los escritores conocidos dejan utc pero la muestra parece local |
| aesthetic_sessions | created_at | `mixed` (lee local) | baja | default:utc | 117 · 0% · 100% / 75% | los escritores conocidos dejan utc pero la muestra parece local |
| aesthetic_sessions | deleted_at | `utc` | alta | function:utc | — | todos los escritores conocidos dejan utc |
| aesthetic_sessions | updated_at | `mixed` (lee local) | baja | default:utc, function:utc×4 | 117 · 0% · 100% / 85% | los escritores conocidos dejan utc pero la muestra parece local |
| aesthetic_sessions | voided_at | `utc` | alta | function:utc | — | todos los escritores conocidos dejan utc |
| ai_generated_appointments | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| ai_generated_appointments | fecha | `revisar` | baja | — | — | nadie la escribe hoy (solo workflows inactivos o nada) |
| ai_generated_appointments | updated_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| alert_actions | performed_at | `mixed` (lee local) | baja | default:utc, workflow:utc×6 | 977 · 0% · 98% / 60% | los escritores conocidos dejan utc pero la muestra parece local |
| alert_categories | created_at | `utc` | alta | default:utc | 5 · 0% | todos los escritores conocidos dejan utc |
| alert_categories | updated_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 5 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| alert_instances | completed_at | `mixed` (lee local) | media | workflow-mapping:local, workflow:utc×2 | 471 · 0% · 100% / 16% | escriben hora local (1) y UTC (2); se lee como local |
| alert_instances | created_at | `utc` | alta | default:utc | 570 · 0% · 95% / 100% | todos los escritores conocidos dejan utc |
| alert_instances | event_date | `mixed` (lee local) | media | function:other×2, function:utc, workflow:local×2 | 570 · 20% · 78% / 55% | escriben hora local (2) y UTC (1); se lee como local |
| alert_instances | updated_at | `utc` | alta | default:utc, function:utc, workflow:utc×4 | 570 · 0% · 95% / 100% | todos los escritores conocidos dejan utc |
| alert_rules | created_at | `utc` | alta | default:utc | 8 · 0% | todos los escritores conocidos dejan utc |
| alert_rules | next_execution_at | `revisar` | baja | workflow:other | 6 · 100% | solo valores de la app (formato desconocido); sin muestra concluyente |
| alert_rules | updated_at | `mixed` (lee utc) | media | default:utc, workflow-mapping:local, workflow:utc | 8 · 0% | escriben hora local (1) y UTC (2); se lee como utc |
| alert_schedule_runs | completed_at | `local` | alta | workflow-mapping:local | 45 · 0% | todos los escritores conocidos dejan local |
| alert_schedule_runs | started_at | `mixed` (lee local) | baja | default:utc | 87 · 0% · 61% / 29% | los escritores conocidos dejan utc pero la muestra parece local |
| alert_system_config | updated_at | `utc` | alta | default:utc | 6 · 0% | todos los escritores conocidos dejan utc |
| appointment_action_tokens | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| appointment_action_tokens | expires_at | `revisar` | baja | workflow:other | — | solo valores de la app (formato desconocido); sin muestra concluyente |
| appointment_action_tokens | last_used_at | `utc` | alta | workflow:utc | — | todos los escritores conocidos dejan utc |
| appointment_action_tokens | revoked_at | `revisar` | baja | — | — | nadie la escribe hoy (solo workflows inactivos o nada) |
| appointments | created_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local, workflow:other×2, workflow:utc×2 | 5000 · 0% · 99% / 57% | escriben hora local (1) y UTC (3); se lee como local |
| appointments | end_datetime | `local` | media | workflow-mapping:app×2, workflow:app×5, workflow:other×2 | 5000 · 0% · 100% / 72% | solo valores de la app (formato desconocido); la muestra dice local |
| appointments | start_datetime | `local` | media | workflow-mapping:app×2, workflow:app×5, workflow:other×2 | 5000 · 0% · 100% / 56% | solo valores de la app (formato desconocido); la muestra dice local |
| appointments | updated_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local×6, workflow:local, workflow:other×5, workflow:utc×10 | 5000 · 0% · 99% / 59% | escriben hora local (7) y UTC (11); se lee como local |
| attachments | created_at | `mixed` (lee local) | baja | default:utc | 112 · 0% · 86% / 61% | los escritores conocidos dejan utc pero la muestra parece local |
| audit_log | changed_at | `utc` | alta | default:utc | 5000 · 0% · 100% / 100% | todos los escritores conocidos dejan utc |
| calendar_settings | created_at | `utc` | alta | default:utc | 1 · 0% | todos los escritores conocidos dejan utc |
| calendar_settings | updated_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 1 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| calendar_sources | created_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 21 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| calendar_sources | updated_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 21 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| calendar_users | created_at | `utc` | alta | default:utc | 37 · 0% | todos los escritores conocidos dejan utc |
| cash_movements | created_at | `mixed` (lee local) | baja | default:utc | 3538 · 0% · 100% / 75% | los escritores conocidos dejan utc pero la muestra parece local |
| cash_points | created_at | `utc` | alta | default:utc | 5 · 0% | todos los escritores conocidos dejan utc |
| cash_points | updated_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 5 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| cash_sessions | closed_at | `local` | alta | workflow-mapping:local | 399 · 0% · 100% / 100% | todos los escritores conocidos dejan local |
| cash_sessions | opened_at | `mixed` (lee local) | baja | default:utc | 401 · 0% · 100% / 0% | los escritores conocidos dejan utc pero la muestra parece local |
| chat_registered | timestamp | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| clinic | created_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local×2 | 1 · 0% | escriben hora local (2) y UTC (1); se lee como local |
| clinic_schedules | created_at | `mixed` (lee utc) | media | default:utc, workflow-mapping:local, workflow:utc | 38 · 0% | escriben hora local (1) y UTC (2); se lee como utc |
| clinics | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| communication_channels | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| communication_templates | created_at | `utc` | alta | default:utc | 14 · 0% | todos los escritores conocidos dejan utc |
| communication_templates | updated_at | `mixed` (lee utc) | media | default:utc, workflow-mapping:local, workflow:utc | 14 · 0% | escriben hora local (1) y UTC (2); se lee como utc |
| conversation_audit_logs | timestamp | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| conversations | ended_at | `revisar` | baja | — | — | nadie la escribe hoy (solo workflows inactivos o nada) |
| conversations | started_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| databasechangeloglock | lockgranted | `revisar` | baja | — | — | nadie la escribe hoy (solo workflows inactivos o nada) |
| error_logs | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| group_patients | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| group_provider | created_at | `utc` | alta | default:utc | 13 · 0% | todos los escritores conocidos dejan utc |
| group_services | created_at | `utc` | alta | default:utc | 18 · 0% | todos los escritores conocidos dejan utc |
| groups | created_at | `utc` | alta | default:utc | 4 · 0% | todos los escritores conocidos dejan utc |
| groups | updated_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 4 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| groups_prov | created_at | `utc` | alta | default:utc | 6 · 0% | todos los escritores conocidos dejan utc |
| groups_prov | updated_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 6 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| habitos_paciente | fecha_actualizacion | `mixed` (lee utc) | media | default:utc, workflow-mapping:local, workflow:utc | — | escriben hora local (1) y UTC (2); se lee como utc |
| invoice_allocations | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| invoices | created_at | `mixed` (lee local) | media | default:utc, workflow:app, workflow:local×2 | 3436 · 0% · 100% / 72% | escriben hora local (2) y UTC (1); se lee como local |
| log_cotizaciones_json | fecha | `revisar` | baja | — | 35 · 0% | nadie la escribe hoy (solo workflows inactivos o nada) |
| logout_log | created_at | `utc` | alta | default:utc | 1 · 0% | todos los escritores conocidos dejan utc |
| logout_log | logout_time | `revisar` | baja | — | 1 · 0% | nadie la escribe hoy (solo workflows inactivos o nada) |
| measurement_units | created_at | `utc` | alta | default:utc | 4 · 0% | todos los escritores conocidos dejan utc |
| measurement_units | updated_at | `utc` | alta | default:utc, function:utc×2 | 4 · 0% | todos los escritores conocidos dejan utc |
| mensajes_entrada | timestamp | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| mensajes_prueba | timestamp | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| messages | timestamp | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| miscellaneous_attachments | uploaded_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| miscellaneous_categories | created_at | `mixed` (lee utc) | media | default:utc, workflow-mapping:local | 115 · 0% · 56% / 100% | escriben hora local (1) y UTC (1); se lee como utc |
| miscellaneous_categories | updated_at | `mixed` (lee utc) | media | default:utc, workflow-mapping:local | 115 · 0% · 56% / 100% | escriben hora local (1) y UTC (1); se lee como utc |
| miscellaneous_transactions | completed_at | `mixed` (lee local) | baja | function:utc | 305 · 0% · 100% / 79% | los escritores conocidos dejan utc pero la muestra parece local |
| miscellaneous_transactions | created_at | `mixed` (lee local) | baja | default:utc | 309 · 0% · 100% / 79% | los escritores conocidos dejan utc pero la muestra parece local |
| miscellaneous_transactions | updated_at | `mixed` (lee local) | baja | default:utc, function:utc, trigger:utc, workflow:utc | 309 · 0% · 100% / 79% | los escritores conocidos dejan utc pero la muestra parece local |
| mutual_societies | created_at | `utc` | alta | default:utc | 51 · 0% · 100% / 100% | todos los escritores conocidos dejan utc |
| mutual_societies | updated_at | `mixed` (lee utc) | media | default:utc, workflow-mapping:local, workflow:utc | 51 · 0% · 100% / 100% | escriben hora local (1) y UTC (2); se lee como utc |
| notifications | created_at | `mixed` (lee local) | media | default:utc, function:other, workflow:local×7, workflow:other×4, workflow:utc×4 | 554 · 0% · 61% / 47% | escriben hora local (7) y UTC (5); se lee como local |
| notifications | read_at | `revisar` | baja | — | — | nadie la escribe hoy (solo workflows inactivos o nada) |
| order_items | completed_date | `mixed` (lee local) | baja | workflow-mapping:app, workflow:utc | 3319 · 0% · 100% / 72% | los escritores conocidos dejan utc pero la muestra parece local; además hay valores de la app (1) |
| order_items | invoiced_date | `local` | media | — | 3319 · 0% · 100% / 72% | nadie la escribe hoy (solo workflows inactivos o nada); la muestra dice local |
| order_items | scheduled_date | `mixed` (lee local) | baja | workflow-mapping:app, workflow:app×2, workflow:utc | 3319 · 0% · 100% / 54% | los escritores conocidos dejan utc pero la muestra parece local; además hay valores de la app (3) |
| orders | created_at | `mixed` (lee local) | baja | default:utc, workflow:utc×2 | 3319 · 0% · 100% / 72% | los escritores conocidos dejan utc pero la muestra parece local |
| patient_prescriptions | created_at | `utc` | alta | default:utc, workflow:utc | — | todos los escritores conocidos dejan utc |
| patient_prescriptions | updated_at | `utc` | alta | default:utc, workflow:utc×2 | — | todos los escritores conocidos dejan utc |
| payment_allocations | created_at | `utc` | alta | default:utc | 5 · 0% | todos los escritores conocidos dejan utc |
| payments | created_at | `mixed` (lee local) | baja | default:utc, workflow-mapping:app, workflow:app | 3298 · 0% · 100% / 76% | los escritores conocidos dejan utc pero la muestra parece local; además hay valores de la app (2) |
| perio_exam_amendments | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| perio_exam_events | at | `utc` | alta | default:utc | 13 · 0% | todos los escritores conocidos dejan utc |
| perio_exams | closed_at | `mixed` (lee local) | baja | function:utc | 59 · 0% · 97% / 51% | los escritores conocidos dejan utc pero la muestra parece local |
| perio_exams | created_at | `utc` | alta | default:utc | 73 · 0% · 97% / 92% | todos los escritores conocidos dejan utc |
| perio_exams | deleted_at | `utc` | alta | function:utc | — | todos los escritores conocidos dejan utc |
| perio_exams | updated_at | `utc` | alta | default:utc, function:utc×3 | 73 · 0% · 97% / 92% | todos los escritores conocidos dejan utc |
| perio_exams | voided_at | `revisar` | baja | — | — | nadie la escribe hoy (solo workflows inactivos o nada) |
| prescription_templates | created_at | `utc` | alta | default:utc, workflow:utc | 2 · 0% | todos los escritores conocidos dejan utc |
| prescription_templates | updated_at | `utc` | alta | default:utc, workflow:utc×2 | 2 · 0% | todos los escritores conocidos dejan utc |
| quotes | created_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local, workflow:utc | 3435 · 0% · 100% / 56% | escriben hora local (1) y UTC (2); se lee como local |
| quotes | updated_at | `mixed` (lee utc) | media | default:utc, function:utc, workflow-mapping:local×3, workflow:utc×5 | 3435 · 0% · 100% / 98% | escriben hora local (3) y UTC (7); se lee como utc |
| reminder_series | anchor_start | `revisar` | baja | function:other | 1 · 0% | solo valores de la app (formato desconocido); sin muestra concluyente |
| reminder_series | created_at | `utc` | alta | default:utc, function:utc | 1 · 0% | todos los escritores conocidos dejan utc |
| reminder_series | generated_until | `revisar` | baja | function:other | 1 · 0% | solo valores de la app (formato desconocido); sin muestra concluyente |
| reminder_series | updated_at | `utc` | alta | default:utc, function:utc×5 | 1 · 0% | todos los escritores conocidos dejan utc |
| reminders | completed_at | `utc` | alta | function:utc×2, workflow:utc×2 | — | todos los escritores conocidos dejan utc |
| reminders | created_at | `utc` | alta | default:utc, function:utc, workflow:utc | — | todos los escritores conocidos dejan utc |
| reminders | end_datetime | `revisar` | baja | function:other×2, workflow:app | — | solo valores de la app (formato desconocido); sin muestra concluyente |
| reminders | start_datetime | `revisar` | baja | function:other×2, workflow:app | — | solo valores de la app (formato desconocido); sin muestra concluyente |
| reminders | updated_at | `utc` | alta | default:utc, function:utc×4, workflow:utc×2 | — | todos los escritores conocidos dejan utc |
| roles | created_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 9 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| sedes | created_at | `utc` | alta | default:utc | 5 · 0% | todos los escritores conocidos dejan utc |
| sedes | updated_at | `mixed` (lee local) | media | default:utc, workflow-mapping:local | 5 · 0% | escriben hora local (1) y UTC (1); se lee como local |
| sequence_notes | created_at | `utc` | alta | default:utc | — | todos los escritores conocidos dejan utc |
| service_aesthetic_config | updated_at | `utc` | alta | default:utc, function:utc×2 | 5 · 0% | todos los escritores conocidos dejan utc |
| service_catalog | created_at | `mixed` (lee utc) | media | default:utc, workflow-mapping:local | 120 · 0% · 35% / 96% | escriben hora local (1) y UTC (1); se lee como utc |
| service_catalog | image_updated_at | `utc` | alta | workflow:utc | — | todos los escritores conocidos dejan utc |
| service_consent_templates | updated_at | `utc` | alta | default:utc, function:utc | 1 · 0% | todos los escritores conocidos dejan utc |
| sticky_notes | created_at | `utc` | alta | default:utc | 2 · 0% | todos los escritores conocidos dejan utc |
| sticky_notes | updated_at | `utc` | alta | workflow:utc×2 | 1 · 0% | todos los escritores conocidos dejan utc |
| study_order_booking_tokens | created_at | `local` | alta | default:local | — | todos los escritores conocidos dejan local |
| study_order_booking_tokens | expires_at | `revisar` | baja | workflow:other | — | solo valores de la app (formato desconocido); sin muestra concluyente |
| study_order_booking_tokens | last_used_at | `local` | alta | workflow:local | — | todos los escritores conocidos dejan local |
| study_order_booking_tokens | revoked_at | `local` | alta | workflow:local | — | todos los escritores conocidos dejan local |
| study_order_events | created_at | `local` | alta | default:local, function:local | 167 · 1% · 72% / 57% | todos los escritores conocidos dejan local; la muestra coincide |
| study_order_items | created_at | `local` | alta | default:local | 76 · 0% · 100% / 93% | todos los escritores conocidos dejan local |
| study_order_items | updated_at | `local` | alta | default:local, trigger:local | 76 · 0% · 100% / 93% | todos los escritores conocidos dejan local |
| study_order_options | created_at | `local` | alta | default:local | 46 · 0% | todos los escritores conocidos dejan local |
| study_order_options | updated_at | `local` | alta | default:local, trigger:local | 46 · 0% | todos los escritores conocidos dejan local |
| study_order_review_items | created_at | `local` | alta | default:local | — | todos los escritores conocidos dejan local |
| study_order_review_items | reviewed_at | `revisar` | baja | — | — | nadie la escribe hoy (solo workflows inactivos o nada) |
| study_orders | acknowledged_at | `revisar` | baja | — | 16 · 6% | nadie la escribe hoy (solo workflows inactivos o nada) |
| study_orders | assigned_at | `revisar` | baja | — | 7 · 0% | nadie la escribe hoy (solo workflows inactivos o nada) |
| study_orders | cancelled_at | `local` | alta | workflow:local | 3 · 0% | todos los escritores conocidos dejan local |
| study_orders | completed_at | `revisar` | baja | — | 5 · 0% | nadie la escribe hoy (solo workflows inactivos o nada) |
| study_orders | created_at | `local` | alta | default:local | 40 · 0% | todos los escritores conocidos dejan local |
| study_orders | delivered_at | `revisar` | baja | — | 2 · 0% | nadie la escribe hoy (solo workflows inactivos o nada) |
| study_orders | submitted_at | `local` | alta | workflow:local | 36 · 3% | todos los escritores conocidos dejan local |
| study_orders | updated_at | `local` | alta | default:local, trigger:local | 40 · 0% | todos los escritores conocidos dejan local |
| system_configurations | updated_at | `mixed` (lee utc) | media | default:utc, trigger:utc, workflow-mapping:local | 40 · 0% | escriben hora local (1) y UTC (2); se lee como utc |
| token_blacklist | blacklisted_at | `revisar` | baja | — | 1 · 0% | nadie la escribe hoy (solo workflows inactivos o nada) |
| token_blacklist | created_at | `utc` | alta | default:utc | 1 · 0% | todos los escritores conocidos dejan utc |
| token_blacklist | expires_at | `revisar` | baja | — | 1 · 100% | nadie la escribe hoy (solo workflows inactivos o nada) |
| treatment_sequences | created_at | `mixed` (lee local) | baja | default:utc | 234 · 0% · 100% / 70% | los escritores conocidos dejan utc pero la muestra parece local |
| user_balances | last_updated_at | `utc` | alta | default:utc, function:utc×2 | 220 · 0% · 99% / 100% | todos los escritores conocidos dejan utc |
| user_communication_preferences | updated_at | `utc` | alta | default:utc | 426 · 0% · 3% / 100% | todos los escritores conocidos dejan utc; la muestra coincide |
| users | appointment_date | `revisar` | baja | workflow-mapping:app×2 | 9 · 11% | solo valores de la app (formato desconocido); sin muestra concluyente |
| users | created_at | `utc` | alta | default:utc | 282 · 1% · 86% / 82% | todos los escritores conocidos dejan utc |
| users | email_bounced_at | `utc` | alta | workflow:utc | — | todos los escritores conocidos dejan utc |
| users | last_login_timestamp | `utc` | alta | workflow:utc | 5 · 0% | todos los escritores conocidos dejan utc |
| users | login_code_expires_at | `utc` | alta | workflow:utc×2 | 1 · 0% | todos los escritores conocidos dejan utc |
| users | login_code_sent_at | `utc` | alta | workflow:utc×2 | 5 · 0% | todos los escritores conocidos dejan utc |
| users | signature_updated_at | `utc` | alta | workflow:utc×2 | 2 · 0% | todos los escritores conocidos dejan utc |
| users | token_expiry | `revisar` | baja | workflow:app | 1 · 0% | solo valores de la app (formato desconocido); sin muestra concluyente |
| users | updated_at | `utc` | alta | default:utc, trigger:utc, workflow:utc×8 | 282 · 0% · 92% / 100% | todos los escritores conocidos dejan utc |
| whatsapp_conversation_activity | last_message_at | `utc` | alta | default:utc, workflow:utc×7 | 48 · 0% | todos los escritores conocidos dejan utc |
| whatsapp_conversation_activity | paused_at | `utc` | alta | workflow:utc×3 | — | todos los escritores conocidos dejan utc |
| whatsapp_conversation_activity | processing_started_at | `utc` | alta | workflow:utc | — | todos los escritores conocidos dejan utc |
| whatsapp_conversation_activity | updated_at | `utc` | alta | default:utc, workflow:utc×7 | 48 · 0% | todos los escritores conocidos dejan utc |

## Escritores por columna

### abandonment_alerts

- **triggered_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### aesthetic_consent_signatures

- **signed_at** → `utc`
  - function · `utc` · aesthetic_consents_sign(): `COALESCE(NULLIF(p_payload->>'signedAt', '')::timestamp, NOW()::timestamp)`

### aesthetic_consents

- **signed_at** → `utc`
  - function · `utc` · aesthetic_consent_save(): `COALESCE(NULLIF(p_payload->>'signedAt', '')::timestamp, NOW()::timestamp)`

### aesthetic_marks

- **created_at** → `mixed`
  - function · `utc` · aesthetic_session_save(): `COALESCE(NULLIF(v_mark->>'createdAt', '')::timestamp, NOW()::timestamp)`

### aesthetic_photos

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
- **taken_at** → `utc`
  - function · `utc` · aesthetic_photo_add(): `NOW()`

### aesthetic_service_consents

- **template_updated_at** → `revisar`
  - function · `other` · aesthetic_consents_sign(): `NULLIF(v_consent->>'templateUpdatedAt', '')::timestamp`

### aesthetic_session_events

- **at** → `mixed`
  - default · `utc` · DEFAULT: `now()`

### aesthetic_session_notes

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`

### aesthetic_sessions

- **closed_at** → `mixed`
  - function · `utc` · aesthetic_session_close(): `NOW()`
- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
- **deleted_at** → `utc`
  - function · `utc` · aesthetic_session_delete(): `NOW()`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · aesthetic_session_close(): `NOW()`
  - function · `utc` · aesthetic_session_delete(): `NOW()`
  - function · `utc` · aesthetic_session_save(): `NOW()`
  - function · `utc` · aesthetic_session_void(): `NOW()`
- **voided_at** → `utc`
  - function · `utc` · aesthetic_session_void(): `NOW()`

### ai_generated_appointments

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### alert_actions

- **performed_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow · `utc` · Alert Email Auto-Send › Record Sent Action: `now()`
  - workflow · `utc` · Alert Email Auto-Send › Record Failed Action: `now()`
  - workflow · `utc` · Alert Staff Notify › Record alert action: `now()`
  - workflow · `utc` · Alert WhatsApp Auto-Send › Record Sent Action: `now()`
  - workflow · `utc` · Alert WhatsApp Auto-Send › Record Failed Action: `now()`
  - workflow · `utc` · Appointment Email Action › Apply Email Action: `now()`

### alert_categories

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Alert Categories CRUD › Update alert categories: `={{ $now }}`

### alert_instances

- **completed_at** → `mixed`
  - workflow · `utc` · Alert Email Auto-Send › Mark Alert Completed: `now()`
  - workflow-mapping · `local` · Alert Instances › Mark as completed: `={{ $now }}`
  - workflow · `utc` · Alert WhatsApp Auto-Send › Mark Alert Completed: `now()`
- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **event_date** → `mixed`
  - function · `other` · lab_order_ready_alert(): `v_order.ready_at`
  - function · `utc` · lab_stage_alert_on_enter(): `(v_order->>'stage_entered_at')::timestamptz AT TIME ZONE 'UTC'`
  - function · `other` · lab_stage_alert_on_enter(): `g.event_date`
  - workflow · `local` · Alert Rules › Create alert instance: `COALESCE(NULLIF($10::text, '')::timestamp, '{{ $now }}'::timestamp)`
  - workflow · `local` · Alert Scheduler › Create alert instance: `COALESCE(NULLIF($10::text, '')::timestamp, '{{ $now }}'::timestamp)`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - function · `utc` · lab_order_alerts_resolve(): `now()`
  - workflow · `utc` · Alert Email Auto-Send › Mark Alert Completed: `now()`
  - workflow · `utc` · Alert Rules › Create alert instance: `now()`
  - workflow · `utc` · Alert Scheduler › Create alert instance: `now()`
  - workflow · `utc` · Alert WhatsApp Auto-Send › Mark Alert Completed: `now()`

### alert_rules

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **next_execution_at** → `revisar`
  - workflow · `other` · Alert Scheduler › Update rule next execution: `CASE WHEN recurrence_type = 'DAILY' THEN (CAST($1 AS TIMESTAMP) + INTERVAL '1 day') WHEN recurrence_type = …`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Alert Rules › Update alert rule: `={{ $now }}`
  - workflow · `utc` · Alert Scheduler › Update rule next execution: `CURRENT_TIMESTAMP`

### alert_schedule_runs

- **completed_at** → `local`
  - workflow-mapping · `local` · Alert Scheduler › Update schedule run: `={{ $now }}`
- **started_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### alert_system_config

- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### appointment_action_tokens

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
- **expires_at** → `revisar`
  - workflow · `other` · Alert Email Auto-Send › Store Action Token: `NULLIF($5::text, '')::timestamp`
- **last_used_at** → `utc`
  - workflow · `utc` · Appointment Email Action › Apply Email Action: `now()`

### appointments

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `local` · All Appointment Workflows › Update rows in a appointments1: `={{ $now.toISO() }}`
  - workflow · `utc` · All Appointment Workflows › Apply Reschedule: `NOW()`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Insert appointment: `p.now_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Reschedule appointment: `p.now_local`
  - workflow · `utc` · Whats App › Apply Reschedule1: `NOW()`
- **end_datetime** → `local`
  - workflow-mapping · `app` · All Appointment Workflows › Update rows in a appointments: `={{ $('appointments/upsert').item.json.body.end }}`
  - workflow-mapping · `app` · All Appointment Workflows › Update rows in a appointments1: `={{ $('appointments/upsert_noauth').item.json.body.end }}`
  - workflow · `app` · All Appointment Workflows › Apply Reschedule: `$5`
  - workflow · `app` · All Appointment Workflows › Insert_If_Missing1: `$6::timestamp`
  - workflow · `app` · Import Appointments › Insertar Cita: `$4::timestamp`
  - workflow · `other` · Importar desde Odontosys - All flows › Postgres: Crear Appointments _(inactivo)_: `f.end_dt`
  - workflow · `other` · Importar desde Odontosys - All flows › Postgres: Crear Appointments1 _(inactivo)_: `f.end_dt`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Insert appointment: `p.end_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Reschedule appointment: `p.end_local`
  - workflow · `app` · Whats App › Apply Reschedule1: `$5::timestamp`
  - workflow · `app` · Whats App › Insert Appointment: `$5::timestamp`
- **start_datetime** → `local`
  - workflow-mapping · `app` · All Appointment Workflows › Update rows in a appointments: `={{ $('appointments/upsert').item.json.body.start }}`
  - workflow-mapping · `app` · All Appointment Workflows › Update rows in a appointments1: `={{ $('appointments/upsert_noauth').item.json.body.start }}`
  - workflow · `app` · All Appointment Workflows › Apply Reschedule: `$4`
  - workflow · `app` · All Appointment Workflows › Insert_If_Missing1: `$5::timestamp`
  - workflow · `app` · Import Appointments › Insertar Cita: `$3::timestamp`
  - workflow · `other` · Importar desde Odontosys - All flows › Postgres: Crear Appointments _(inactivo)_: `f.start_dt`
  - workflow · `other` · Importar desde Odontosys - All flows › Postgres: Crear Appointments1 _(inactivo)_: `f.start_dt`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Insert appointment: `p.start_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Reschedule appointment: `p.start_local`
  - workflow · `app` · Whats App › Apply Reschedule1: `$4::timestamp`
  - workflow · `app` · Whats App › Insert Appointment: `$4::timestamp`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `local` · All Appointment Workflows › Cancel_Patient_Appointment: `={{ $now.toISO() }}`
  - workflow-mapping · `local` · All Appointment Workflows › Update_Appointment_Color: `={{ $now.toISO() }}`
  - workflow-mapping · `local` · All Appointment Workflows › Update rows in a appointments: `={{ $now.toISO() }}`
  - workflow-mapping · `local` · All Appointment Workflows › Cancel_appointment: `={{ $now.toISO() }}`
  - workflow-mapping · `local` · All Appointment Workflows › Update rows in a appointments1: `={{ $now.toISO() }}`
  - workflow-mapping · `local` · All Appointment Workflows › Cancel_appointment1: `={{ $now.toISO() }}`
  - workflow · `utc` · All Appointment Workflows › Apply Update + Log: `NOW()`
  - workflow · `utc` · All Appointment Workflows › Apply Reschedule: `NOW()`
  - workflow · `utc` · All Appointment Workflows › Apply Reschedule: `NOW()`
  - workflow · `utc` · All Appointment Workflows › Insert_If_Missing1: `NOW()`
  - workflow · `utc` · Appointment Email Action › Apply Email Action: `now()`
  - workflow · `utc` · Importar desde Odontosys - All flows › Postgres: Crear Appointments _(inactivo)_: `now()`
  - workflow · `utc` · Importar desde Odontosys - All flows › Postgres: Crear Appointments1 _(inactivo)_: `now()`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Insert appointment: `p.now_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Cancel appointment: `d.now_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Confirm appointment: `d.now_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Reschedule appointment: `p.now_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Reschedule appointment: `p.now_local`
  - workflow · `utc` · Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps) › Update Status: `NOW()`
  - workflow · `utc` · Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps) › Cancel Appt + Get Position: `NOW()`
  - workflow · `utc` · Whats App › Cancel Appointment + Log1: `NOW()`
  - workflow · `utc` · Whats App › Apply Reschedule1: `NOW()`
  - workflow · `utc` · Whats App › Apply Reschedule1: `NOW()`
  - workflow · `local` · WhatsApp - Order Agent › Book: Submit Order: `(now() AT TIME ZONE 'America/Montevideo')`

### attachments

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`

### audit_log

- **changed_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### calendar_settings

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · All Appointment Workflows › Update calendar_settings: `={{ $now.toISO() }}`

### calendar_sources

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · All Appointment Workflows › update rows in a calendar_sources: `={{ $now.toISO() }}`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · All Appointment Workflows › update rows in a calendar_sources: `={{ $now.toISO() }}`

### calendar_users

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`

### cash_movements

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`

### cash_points

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `local` · BROU USD-UYU Exchange Rate (Gemini AI) › Update rows in cash_points: `={{ $now }}`

### cash_sessions

- **closed_at** → `local`
  - workflow-mapping · `local` · BROU USD-UYU Exchange Rate (Gemini AI) › Close Cash Session: `={{ $now.toISO() }}`
- **opened_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`

### chat_registered

- **timestamp** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### clinic

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `local` · Web APIs › Update Clinic Info: `={{ $now }}`
  - workflow-mapping · `local` · Web APIs › Update Clinic Info1: `={{ $now }}`

### clinic_schedules

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `local` · All Appointment Workflows › Update rows in a table12: `={{ $now.toISO() }}`
  - workflow · `utc` · All Appointment Workflows › Insert rows in a table13: `now()`

### clinics

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### communication_channels

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### communication_templates

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Communication Templates CRUD › Update communication template: `={{ $now }}`
  - workflow · `utc` · Patient Portal — Public Clinic Info › Actualizar Clínica1: `NOW()`

### conversation_audit_logs

- **timestamp** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### conversations

- **started_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### error_logs

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### group_patients

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### group_provider

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### group_services

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### groups

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Grupos de pacientes - Grupos del paciente › Update grupo paciente: `={{ $now }}`
  - workflow · `utc` · Importar desde Odontosys - All flows › 1. Upsert grupo _(inactivo)_: `CURRENT_TIMESTAMP`
  - workflow · `utc` · Importar desde Odontosys - All flows › 2. Crear doctor + rol + asociar al grupo _(inactivo)_: `CURRENT_TIMESTAMP`

### groups_prov

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow · `utc` · Importar desde Odontosys - All flows › 1. Upsert grupo1 _(inactivo)_: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Providers Groups › Update grupo proveedor: `={{ $now }}`

### habitos_paciente

- **fecha_actualizacion** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow · `utc` · Anamnesis Agent › Insertar o Actualizar Hábitos: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Clinic History Workflows › Update rows in a table3: `={{ $now.toISO() }}`

### invoice_allocations

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`

### invoices

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `local` · All Sales Quote endpoints › Insert Invoice: `$4`
  - workflow · `local` · Billing › Crear Cabecera Factura: `$7`
  - workflow · `app` · Create imported invoice › Create Invoice: `$6`
  - workflow · `other` · Import Tratamientos Pacientes (Odontosys) › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `TO_TIMESTAMP($2, 'MM/DD/YYYY')`
  - workflow · `other` · Importar desde Odontosys - All flows › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `TO_TIMESTAMP($2, 'MM/DD/YYYY')`

### logout_log

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### measurement_units

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · measurement_unit_delete(): `NOW()`
  - function · `utc` · measurement_unit_save(): `NOW()`

### mensajes_entrada

- **timestamp** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### mensajes_prueba

- **timestamp** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### messages

- **timestamp** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### miscellaneous_attachments

- **uploaded_at** → `utc`
  - default · `utc` · DEFAULT: `now()`

### miscellaneous_categories

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `local` · Miscellaneous › Update Miscs: `={{ $now.toISO() }}`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `utc` · Importar desde Odontosys - All flows › Postgres: Upsert Categorias _(inactivo)_: `now()`
  - workflow-mapping · `local` · Miscellaneous › Update Miscs: `={{ $now.toISO() }}`

### miscellaneous_transactions

- **completed_at** → `mixed`
  - function · `utc` · complete_miscellaneous_transaction(): `NOW()`
- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - trigger · `utc` · update_misc_trx_updated_at → update_updated_at_column(): `now()`
  - function · `utc` · complete_miscellaneous_transaction(): `NOW()`
  - workflow · `utc` · Miscellaneous › Update misc transaction + movement: `NOW()`

### mutual_societies

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow · `utc` · Import Mutual Societies › Actualizar Sociedad Mutual: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Mutual society › Update mutual society: `={{ $now.toISO() }}`

### notifications

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - function · `other` · alert_staff_dispatch_claim(): `v_now_local`
  - workflow · `local` · All Appointment Workflows › Insert Update Notification: `$5`
  - workflow · `local` · All Appointment Workflows › Insert Create Notification: `$5`
  - workflow · `utc` · All Appointment Workflows › Insert Reschedule Notification: `NOW()`
  - workflow · `utc` · All Appointment Workflows › Insert Reassign Notification: `NOW()`
  - workflow · `utc` · All Appointment Workflows › Insert Edit Notification: `NOW()`
  - workflow · `utc` · Appointment Email Action › Insert Cancel Notification: `now()`
  - workflow · `local` · Create Bulk Notification › Insert Create Notification: `$7`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Insert appointment: `p.now_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Cancel appointment: `d.now_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Confirm appointment: `d.now_local`
  - workflow · `other` · Laborarte - Brackets Up · services_external › Reschedule appointment: `p.now_local`
  - workflow · `local` · Reminders - workflows › Insert Reminder Notification: `$4`
  - workflow · `local` · Reminders - workflows › Insert Reminder Notification (Staff): `$3`
  - workflow · `local` · WhatsApp - Order Agent › Book: Notify New Order: `(now() AT TIME ZONE 'America/Montevideo')`
  - workflow · `local` · WhatsApp - Order Agent › Book: Notify Booking: `(now() AT TIME ZONE 'America/Montevideo')`

### order_items

- **completed_date** → `mixed`
  - workflow · `utc` · Import Tratamientos Pacientes (Odontosys) › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `NOW()`
  - workflow · `utc` · Importar desde Odontosys - All flows › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `NOW()`
  - workflow · `utc` · Quote Confirmation or Rejection › Crear Items Orden: `CASE WHEN q.is_sales IS FALSE THEN CURRENT_TIMESTAMP ELSE NULL END`
  - workflow-mapping · `app` · Schedule or Complete Order Service › Completar Servicio: `={{ ($('Validar Entrada').item.json.completed_date ¦¦ $('Validar Entrada').item.json.scheduled_date).toDate…`
- **scheduled_date** → `mixed`
  - workflow · `app` · All Appointment Workflows › Crear Order Items: `$2::timestamptz`
  - workflow · `app` · All Appointment Workflows › Crear Order Items1: `$2::timestamptz`
  - workflow · `utc` · Import Tratamientos Pacientes (Odontosys) › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `NOW()`
  - workflow · `utc` · Importar desde Odontosys - All flows › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `NOW()`
  - workflow · `utc` · Quote Confirmation or Rejection › Crear Items Orden: `CASE WHEN q.is_sales IS FALSE THEN CURRENT_TIMESTAMP ELSE NULL END`
  - workflow-mapping · `app` · Schedule or Complete Order Service › Schedule Servicio: `={{ $('Validar Entrada').item.json.scheduled_date.toDateTime().toISO() }}`

### orders

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `utc` · All Appointment Workflows › Crear Orden: `NOW()`
  - workflow · `utc` · All Appointment Workflows › Crear Orden1: `NOW()`
  - workflow · `utc` · Import Tratamientos Pacientes (Odontosys) › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `NOW()`
  - workflow · `utc` · Importar desde Odontosys - All flows › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `NOW()`

### patient_prescriptions

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `utc` · Prescriptions — Templates & Patient Prescriptions › RX Upsert — Save: `NOW()`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `utc` · Prescriptions — Templates & Patient Prescriptions › RX Upsert — Save: `NOW()`
  - workflow · `utc` · Prescriptions — Templates & Patient Prescriptions › RX Upsert — Save: `NOW()`

### payment_allocations

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`

### payments

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `app` · All Sales Quote endpoints › Update Payment In Place: `={{ $('Detectar cambios').first().json.new_payment_date }}`
  - workflow · `other` · Import Pagos Pacientes (Odontosys) › Insert Pago/Prepago _(inactivo)_: `TO_TIMESTAMP($5, 'MM/DD/YYYY')`
  - workflow · `app` · Import Payments › Insertar Pago: `$5::date`
  - workflow · `other` · Importar desde Odontosys - All flows › Insert Pago/Prepago _(inactivo)_: `TO_TIMESTAMP($5, 'MM/DD/YYYY')`

### perio_exam_amendments

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`

### perio_exam_events

- **at** → `utc`
  - default · `utc` · DEFAULT: `now()`

### perio_exams

- **closed_at** → `mixed`
  - function · `utc` · perio_exam_close(): `NOW()`
- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
- **deleted_at** → `utc`
  - function · `utc` · perio_exam_delete(): `NOW()`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · perio_exam_close(): `NOW()`
  - function · `utc` · perio_exam_delete(): `NOW()`
  - function · `utc` · perio_exam_save(): `NOW()`

### prescription_templates

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `utc` · Prescriptions — Templates & Patient Prescriptions › RXT Upsert — Save: `NOW()`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `utc` · Prescriptions — Templates & Patient Prescriptions › RXT Upsert — Save: `NOW()`
  - workflow · `utc` · Prescriptions — Templates & Patient Prescriptions › RXT Upsert — Save: `NOW()`

### quotes

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `local` · All Sales Quote endpoints › Update: `={{ $json.body.created_at ¦¦ $now.toISO() }}`
  - workflow · `utc` · Import Quotes › Crear Cabecera: `NOW()`
  - workflow · `other` · Import Tratamientos Pacientes (Odontosys) › Upsert Quotes With Lines _(inactivo)_: `TO_TIMESTAMP($4, 'MM/DD/YYYY')`
  - workflow · `other` · Importar desde Odontosys - All flows › Upsert Quotes With Lines _(inactivo)_: `TO_TIMESTAMP($4, 'MM/DD/YYYY')`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · update_quote_payment_status(): `now()`
  - workflow · `utc` · All Appointment Workflows › Confirmar Quote1: `NOW()`
  - workflow · `utc` · All Appointment Workflows › Confirmar Quote: `NOW()`
  - workflow-mapping · `local` · All Sales Quote endpoints › Update: `={{ $now.toISO()}}`
  - workflow · `utc` · Billing › Actualizar estado de facturación del presupuesto: `NOW()`
  - workflow · `utc` · Import Quotes › Crear Cabecera: `NOW()`
  - workflow · `utc` · Import Quotes › Update quote total: `NOW()`
  - workflow · `utc` · Import Tratamientos Pacientes (Odontosys) › Upsert Quotes With Lines _(inactivo)_: `now()`
  - workflow · `utc` · Import Tratamientos Pacientes (Odontosys) › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `NOW()`
  - workflow · `utc` · Importar desde Odontosys - All flows › Upsert Quotes With Lines _(inactivo)_: `now()`
  - workflow · `utc` · Importar desde Odontosys - All flows › Confirm Quote + Order + Invoice (booked) _(inactivo)_: `NOW()`
  - workflow-mapping · `local` · Quote Confirmation or Rejection › Confirmar Presupuesto: `={{ $now.toISO() }}`
  - workflow-mapping · `local` · Quote Confirmation or Rejection › Rechazar Presupuesto: `={{ $now.toISO() }}`

### reminder_series

- **anchor_start** → `revisar`
  - function · `other` · reminders_save(): `v_start`
- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · reminders_save(): `now()`
- **generated_until** → `revisar`
  - function · `other` · reminders_generate_series_occurrences(): `GREATEST(COALESCE(generated_until, v_horizon), v_horizon)`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · reminders_delete_scoped(): `now()`
  - function · `utc` · reminders_generate_series_occurrences(): `now()`
  - function · `utc` · reminders_save(): `now()`
  - function · `utc` · reminders_save(): `now()`
  - function · `utc` · reminders_save(): `now()`

### reminders

- **completed_at** → `utc`
  - function · `utc` · reminders_save(): `CASE WHEN p_payload->>'status' = 'done' THEN now() ELSE NULL END`
  - function · `utc` · reminders_save(): `CASE WHEN EXCLUDED.status = 'done' THEN COALESCE(existing.completed_at, now()) ELSE NULL END`
  - workflow · `utc` · All Appointment Workflows › Upsert Reminder: `CASE WHEN $10::text = 'done' THEN NOW() ELSE NULL END`
  - workflow · `utc` · All Appointment Workflows › Upsert Reminder: `CASE WHEN EXCLUDED.status = 'done' THEN COALESCE(existing.completed_at, NOW()) ELSE NULL END`
- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · reminders_save(): `now()`
  - workflow · `utc` · All Appointment Workflows › Upsert Reminder: `NOW()`
- **end_datetime** → `revisar`
  - function · `other` · reminders_save(): `v_end`
  - function · `other` · reminders_save(): `v_end`
  - workflow · `app` · All Appointment Workflows › Upsert Reminder: `$7::timestamp`
- **start_datetime** → `revisar`
  - function · `other` · reminders_save(): `v_start`
  - function · `other` · reminders_save(): `v_start`
  - workflow · `app` · All Appointment Workflows › Upsert Reminder: `$6::timestamp`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · reminders_delete_scoped(): `now()`
  - function · `utc` · reminders_save(): `now()`
  - function · `utc` · reminders_save(): `now()`
  - function · `utc` · reminders_save(): `now()`
  - workflow · `utc` · All Appointment Workflows › Upsert Reminder: `NOW()`
  - workflow · `utc` · All Appointment Workflows › Upsert Reminder: `NOW() -- Lo compartido lo edita cualquiera`

### roles

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Web APIs › Update rows in a table14: `={{ $now.toISO() }}`

### sedes

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `now()`
  - workflow-mapping · `local` · Sedes › Update sede: `={{ $now }}`

### sequence_notes

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### service_aesthetic_config

- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · service_aesthetic_config_save(): `NOW()`
  - function · `utc` · service_aesthetic_config_save(): `NOW()`

### service_catalog

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - workflow-mapping · `local` · Patient Portal — Public Bookable Services › Update2: `={{ $now.toISO() }}`
- **image_updated_at** → `utc`
  - workflow · `utc` · Patient Portal — Public Bookable Services › Guardar en service_catalog: `NOW()`

### service_consent_templates

- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · service_consent_template_save(): `NOW()`

### sticky_notes

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **updated_at** → `utc`
  - workflow · `utc` · Sticky Notes — Upsert › Actualizar Nota: `CURRENT_TIMESTAMP`
  - workflow · `utc` · Sticky Notes — Upsert › Eliminar Nota: `CURRENT_TIMESTAMP`

### study_order_booking_tokens

- **created_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`
- **expires_at** → `revisar`
  - workflow · `other` · WhatsApp - Order Agent › Book: Booking Token: `v.expires_at`
- **last_used_at** → `local`
  - workflow · `local` · WhatsApp - Order Agent › Book: Public Book: `(now() AT TIME ZONE 'America/Montevideo')`
- **revoked_at** → `local`
  - workflow · `local` · WhatsApp - Order Agent › Book: Booking Token: `(now() AT TIME ZONE 'America/Montevideo')`

### study_order_events

- **created_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`
  - function · `local` · study_order_status_log(): `-- clock_timestamp y no now(): una orden puede avanzar varios pasos en la misma -- transacción y tienen que…`

### study_order_items

- **created_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`
- **updated_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`
  - trigger · `local` · trg_study_order_items_updated_at → set_study_order_updated_at(): `now() AT TIME ZONE 'America/Montevideo'`

### study_order_options

- **created_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`
- **updated_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`
  - trigger · `local` · trg_study_order_options_updated_at → set_study_order_updated_at(): `now() AT TIME ZONE 'America/Montevideo'`

### study_order_review_items

- **created_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`

### study_orders

- **cancelled_at** → `local`
  - workflow · `local` · WhatsApp - Order Agent › Book: Submit Order: `(now() AT TIME ZONE 'America/Montevideo')`
- **created_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`
- **submitted_at** → `local`
  - workflow · `local` · WhatsApp - Order Agent › Book: Submit Order: `(now() AT TIME ZONE 'America/Montevideo')`
- **updated_at** → `local`
  - default · `local` · DEFAULT: `(now() AT TIME ZONE 'America/Montevideo'::text)`
  - trigger · `local` · trg_study_orders_updated_at → set_study_order_updated_at(): `now() AT TIME ZONE 'America/Montevideo'`

### system_configurations

- **updated_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - trigger · `utc` · update_system_configurations_updated_at → update_updated_at_column(): `now()`
  - workflow-mapping · `local` · Web APIs › Update rows in a table16: `={{ $now.toISO() }}`

### token_blacklist

- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### treatment_sequences

- **created_at** → `mixed`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### user_balances

- **last_updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - function · `utc` · recalculate_user_balance(): `now()`
  - function · `utc` · recalculate_user_balance(): `now()`

### user_communication_preferences

- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`

### users

- **appointment_date** → `revisar`
  - workflow-mapping · `app` · Users Workflows › Update appointment field: `={{ $json.body.appointment_date }}`
  - workflow-mapping · `app` · Users Workflows › Update appointment field1: `={{ null }}`
- **created_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
- **email_bounced_at** → `utc`
  - workflow · `utc` · Patient Portal — Public Clinic Info › Marcar Rebote: `NOW()`
- **last_login_timestamp** → `utc`
  - workflow · `utc` · Patient Portal — Public Clinic Info › Limpiar Código1: `NOW()`
- **login_code_expires_at** → `utc`
  - workflow · `utc` · Patient Portal — Public Clinic Info › Guardar Código1: `NOW() + interval '10 minutes'`
  - workflow · `utc` · Patient Portal — Public Clinic Info › Guardar Código: `NOW() + interval '10 minutes'`
- **login_code_sent_at** → `utc`
  - workflow · `utc` · Patient Portal — Public Clinic Info › Guardar Código1: `NOW()`
  - workflow · `utc` · Patient Portal — Public Clinic Info › Guardar Código: `NOW()`
- **signature_updated_at** → `utc`
  - workflow · `utc` · Users — Signature Upload › Limpiar en users: `NOW()`
  - workflow · `utc` · Users — Signature Upload › Guardar en users: `NOW()`
- **token_expiry** → `revisar`
  - workflow · `app` · First time password - Admin send token › Update token values: `$2`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `CURRENT_TIMESTAMP`
  - trigger · `utc` · update_users_updated_at → update_updated_at_column(): `now()`
  - workflow · `utc` · Import Patients › Actualizar Paciente: `CURRENT_TIMESTAMP`
  - workflow · `utc` · Importar desde Odontosys - All flows › 2. Crear doctor + rol + asociar al grupo _(inactivo)_: `CURRENT_TIMESTAMP`
  - workflow · `utc` · Users Workflows › Set responsible contact: `NOW()`
  - workflow · `utc` · Users Workflows › Release contact (create): `NOW()`
  - workflow · `utc` · Users Workflows › Link dependents (create): `NOW()`
  - workflow · `utc` · Users Workflows › Restore contact (create): `NOW()`
  - workflow · `utc` · Users Workflows › Release contact (update): `NOW()`
  - workflow · `utc` · Users Workflows › Link dependents (update): `NOW()`
  - workflow · `utc` · Users Workflows › Restore contact (update): `NOW()`

### whatsapp_conversation_activity

- **last_message_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `utc` · Whats App › Track Inbound Activity: `NOW()`
  - workflow · `utc` · Whats App › Track Inbound Activity: `NOW()`
  - workflow · `utc` · Whats App › Track Outbound Activity: `NOW()`
  - workflow · `utc` · Whats App › Track Outbound Activity: `NOW()`
  - workflow · `utc` · Whats App › Mark Followup Sent: `NOW()`
  - workflow · `utc` · Whats App › Track Human Message + Pause: `NOW()`
  - workflow · `utc` · Whats App › Track Human Message + Pause: `NOW()`
- **paused_at** → `utc`
  - workflow · `utc` · Whats App › Set Conversation Paused: `NOW()`
  - workflow · `utc` · Whats App › Track Human Message + Pause: `NOW()`
  - workflow · `utc` · Whats App › Track Human Message + Pause: `NOW()`
- **processing_started_at** → `utc`
  - workflow · `utc` · Whats App › Try Acquire Agent Lock: `NOW()`
- **updated_at** → `utc`
  - default · `utc` · DEFAULT: `now()`
  - workflow · `utc` · Whats App › Track Inbound Activity: `NOW()`
  - workflow · `utc` · Whats App › Track Outbound Activity: `NOW()`
  - workflow · `utc` · Whats App › Find Due Conversations: `NOW()`
  - workflow · `utc` · Whats App › Mark Followup Sent: `NOW()`
  - workflow · `utc` · Whats App › Set Conversation Paused: `NOW()`
  - workflow · `utc` · Whats App › Auto-Release Expired Handoffs: `NOW()`
  - workflow · `utc` · Whats App › Track Human Message + Pause: `NOW()`

