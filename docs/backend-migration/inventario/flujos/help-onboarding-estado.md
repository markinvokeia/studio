<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Onboarding Estado

- **id n8n:** `myGuDMAUBYEMyKXE` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Onboarding Estado.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:29:10.452Z

## Entradas (1)

### GET `/help/onboarding/status`

Complejidad **S** · SQL 0 lee / 1 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | GET /help/onboarding/status · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer User ID | code | JS 299 chars | corta |
| 3 | Calcular Estado | postgres | SQL (escribe): `WITH s AS ( SELECT * FROM public.help_onboarding_compute()` | corta |
| 4 | Formatear Respuesta | code | JS 445 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
