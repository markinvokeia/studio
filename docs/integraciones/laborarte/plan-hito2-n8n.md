# Hito 2 Laborarte — plan de implementación en n8n (interno)

Uso interno de Invoke. No compartir con Laborarte: el contrato para ellos es `contrato-api-gestion-citas-hito2.docx`.

Cada servicio `_external` se crea como flujo nuevo, tomando la lógica del flujo de referencia indicado, y cumple el [estándar de flujos externos](../estandar-flujos-externos.md) (validación de la key y registro en `external_api_log`). Los flujos de referencia no se tocan.

| Servicio | Flujo de referencia (`docs/n8n-flows/`) | Cambios |
| --- | --- | --- |
| `GET sedes_external` | `Sedes.json` → `sedes_noauth` | Solo activas; agregar `calendar_sources` agrupados por `sede_id`; sin paginación |
| `GET doctors_external` | `Users Workflows.json` → `users/doctors_noauth` | Sin email ni teléfono; agregar servicios del profesional; filtro `service_id` |
| `GET services_external` | `Patient Portal — Public Bookable Services.json` → nodo «Buscar Servicios Agendables» | `id` → `service_id`; ocultar precio según `show_pricing` |
| `GET patients/search_external` | Consulta de `appointments/search` (`All Appointment Workflows.json`) | Flujo nuevo; comparar los últimos 8 dígitos del teléfono del paciente y del tutor |
| `POST patients_external` | `Whats App.json` → `agent-tools/register-patient` | Deduplicar por dígitos (hoy compara el texto exacto); sumar `identity_document`; `201` vs `200` |
| `GET appointments/availability_external` | `Whats App.json` → `agent-tools/check-availability` + `Agent_Availability2.json` | `service_id` en vez del fijo «Consulta general»; rango de hasta 7 días; filtrar profesionales por servicio (hoy `Agent_Availability2` no lo hace); sin deduplicación por sede ni tope de 6 |
| `POST appointments_external` | `Whats App.json` → `agent-tools/create-appointment` | `service_id` en vez de nombres con `ILIKE`; ventana de reserva de `appointments/upsert` (422); aviso `calendar_changed` |
| `POST appointments/reschedule_external` | `Whats App.json` → `agent-tools/update-appointment` | Aceptar `sede_id` y `doctor_id` nuevos (hoy queda en la misma sede); copiar los servicios a la cita nueva; aviso `calendar_changed` |
| `POST appointments/cancel_external` | `Whats App.json` → `agent-tools/cancel-appointment` | Hoy graba `patient_request`, que no está en `CancellationReason` de la app: usar `in_time` / `late` / `other` |
| `POST appointments/confirm_external` | `All Appointment Workflows.json` → `appointments/update_status` | Fijar `to_status = confirmed`; **parametrizar** «Load Current Appointment», que hoy interpola `appointment_id` en el SQL; omitir el aviso de documento faltante |

## Transversal

- [ ] Validación de la key en un subflujo «External Auth» que llamen los 10 servicios, para que las keys vivan en un solo lugar.
- [ ] Quitar las ramas de modo de prueba de WhatsApp (`whatsapp_test_mode_enabled`).
- [ ] Usuario de integración «Laborarte (API)» como `changed_by` en `appointment_status_log`.
- [ ] Formatear las fechas de salida con offset `-03:00` en un nodo Code final.
- [ ] Migración: `appointments.external_ref` y `users.external_ref` con índice único (idempotencia).
- [ ] Preferencia de clínica: horas mínimas de aviso para clasificar una cancelación como `in_time` o `late`.
- [ ] Opcional: función `book_appointment()` con `pg_advisory_xact_lock` por consultorio y profesional (verifica solapamiento e inserta en la misma transacción).

## Condiciones de uso

- [ ] Datos de prueba en producción (no hay ambiente aparte): sede, consultorios, profesional, usuario de integración, pacientes y servicios de prueba. Durante la etapa de pruebas, «External Auth» limita la key a esos ids (`ALLOWED_CALENDAR_IDS` y equivalentes); al aprobarse, se libera.
- [x] Tabla `external_api_log` (fecha, cliente, endpoint, parámetros, código, error, respuesta recortada, duración en ms, IP), escrita por cada servicio después de responder (script 178).
- [ ] Tablero o alerta sobre `external_api_log`: peticiones por minuto, tiempos de respuesta y errores por key.
- [ ] Suspender una key sin redeploy (marcarla inactiva en la tabla de keys).

## Hallazgos de seguridad en los flujos de referencia

- `agent-tools/*` (WhatsApp) está publicado sin autenticación: cualquiera con la URL puede dar de alta pacientes y crear o cancelar citas si conoce el `patient_id`.
- `users_appointments_noauth` expone todas las citas con datos de pacientes sin autenticación.
- `appointments/update_status` → «Load Current Appointment» interpola `appointment_id` en el SQL (inyección); hoy está detrás de JWT.

## Orden sugerido

Catálogos y búsqueda de paciente (solo lectura) → disponibilidad → confirmar y cancelar → crear y reprogramar.
