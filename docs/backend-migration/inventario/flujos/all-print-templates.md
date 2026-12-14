<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# ALL print-templates

- **id n8n:** `XUslQkqZLyCV8CwC` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/ALL print-templates.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 11
- **actualizado en n8n:** 2026-06-02T01:32:25.558Z

## Entradas (3)

### GET `/print-templates`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | print-templates | webhook | GET /print-templates · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Postgres | postgres | SQL: `SELECT id, template_type, template_html, is_active, created_at AS "createdAt", updated_at AS "updatedAt" FROM doc_print_templates ORDER BY template_type;` | corta |
| 3 | Respond to Webhook | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/print-templates/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | print-templates/upsert | webhook | POST /print-templates/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validate Body | code | JS 425 chars | corta |
| 3 | Postgres1 | postgres | SQL (escribe): `INSERT INTO doc_print_templates (template_type, template_html, is_active) VALUES ($1, $2, $3)` | corta |
| 4 | Respond to Webhook1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### DELETE `/print-templates/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | print-templates/delete | webhook | DELETE /print-templates/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extract + Validate1 | code | JS 682 chars | corta |
| 3 | Postgres2 | postgres | SQL (escribe): `DELETE FROM doc_print_templates WHERE template_type = '{{ $json.template_type }}' RETURNING id, template_type;` | corta |
| 4 | Respond to Webhook2 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
