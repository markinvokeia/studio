<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Onboarding Progreso

- **id n8n:** `Oh5zEewjHhIUTqx1` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Onboarding Progreso.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:28:44.360Z

## Entradas (1)

### POST `/help/onboarding/progress`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /help/onboarding/progress · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 690 chars | corta |
| 3 | Guardar Progreso | postgres | SQL (escribe): `INSERT INTO public.onboarding_progress (step_id, status, notes, updated_by, updated_at) SELECT $1, $2, $3, $4::uuid, now()` | corta |
| 4 | Formatear Respuesta | code | JS 319 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP ={{ $json.status }} | corta |
