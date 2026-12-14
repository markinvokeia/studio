<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Help - Métricas

- **id n8n:** `hYTx5ls1i9TUASWY` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Help - Métricas.json`
- **módulo:** Asistente, ayuda y voz (ola 2) · **nodos:** 5
- **actualizado en n8n:** 2026-10-27T11:28:22.765Z

## Entradas (1)

### GET `/help/insights`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | GET /help/insights · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 379 chars | corta |
| 3 | Calcular Métricas | postgres | SQL: `WITH allowed AS ( SELECT EXISTS (` | corta |
| 4 | Formatear Respuesta | code | JS 357 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP ={{ $json.status }} | corta |
