<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Send Email to User

- **id n8n:** `iuqte7TCM_EiFbvt1bBZA` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Send Email to User.json`
- **módulo:** Correo, documentos y eventos (ola 7) · **nodos:** 7
- **actualizado en n8n:** 2026-03-18T10:17:32.899Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 2 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Check preferences | postgres | SQL: `SELECT (COALESCE(gns.is_enabled, false) AND COALESCE(ucp.is_enabled, true)) AS can_send_notification` | corta |
| 3 | If | if | decisión | corta |
| 4 | Get user email | postgres | SQL: `SELECT email FROM public.users WHERE id = $1 LIMIT 1;` | corta |
| 5 | Not success | set |  | corta |
| 6 | If1 | if | decisión | corta |
| 7 | Call 'Send Email' | executeWorkflow | subflujo → **Send Email** | corta |
