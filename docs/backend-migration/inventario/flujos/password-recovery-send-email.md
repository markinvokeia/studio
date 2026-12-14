<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Password Recovery - Send Email

- **id n8n:** `6lVxgQtXCDiyQthw` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Password Recovery - Send Email.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 11
- **actualizado en n8n:** 2026-02-03T21:05:58.186Z

## Notas del flujo

> ## Recovery password endpoint

## Entradas (1)

### POST `/api/auth/recover/email`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/auth/recover/email | webhook | POST /api/auth/recover/email · auth=none · respuesta=responseNode | corta |
| 2 | Lookup User1 | postgres | SQL: `SELECT id, email FROM public.users WHERE email = $1 LIMIT 1;` | corta |
| 3 | User Exists?1 | if | decisión | corta |
| 4 | Enconde token | jwt | JWT sign | corta |
| 5 | Error: User Not Found2 | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Set data | set |  | corta |
| 7 | Send email | executeWorkflow | subflujo → **Send Email** | corta |
| 8 | Has error? | if | decisión | corta |
| 9 | OK: Email sended | respondToWebhook | responde json · HTTP 200 | corta |
| 10 | Error: User Not Found1 | respondToWebhook | responde json · HTTP 401 | corta |
