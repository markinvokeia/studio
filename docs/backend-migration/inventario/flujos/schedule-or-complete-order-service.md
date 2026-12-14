<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Schedule or Complete Order Service

- **id n8n:** `9ij6Tw21DbvQCVSF` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Schedule or Complete Order Service.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 19
- **actualizado en n8n:** 2026-06-09T18:57:59.439Z

## Notas del flujo

> Obtener el paciente y el servico antes

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 3 lee / 4 escribe · 1 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Validar Entrada | code | JS 1755 chars | **sigue** |
| 3 | Obtener Item Orden | postgres | SQL: `SELECT oi.*, qi.service_id, qi.unit_price, qi.total as quote_total, s.name as service_name, o.user_id, s.duration_minutes as duration FROM order_items oi` | **sigue** |
| 4 | Try Again | set |  | corta |
| 5 | Estado Pendiente o En Progreso | if | decisión | corta |
| 6 | Obtener Paciente | postgres | SQL: `SELECT u.id, u.name, u.email FROM users u WHERE u.id = '{{ $json.user_id }}'` | **sigue** |
| 7 | Presupuesto Completado | set |  | corta |
| 8 | ¿Iniciar o Completar? | if | decisión | corta |
| 9 | Schedule Servicio | postgres | update en `order_items` | corta |
| 10 | Completar Servicio | postgres | update en `order_items` | corta |
| 11 | Marcar en Calendario | executeWorkflow | subflujo → **Agent_Calendar** | corta |
| 12 | Verificar Orden Completa | postgres | SQL: `SELECT COUNT(*)::INT as total_items, COUNT(CASE WHEN oi.status = 'completed' THEN 1 END)::INT as completed_items,` | corta |
| 13 | ¿Todos Completados? | if | decisión | corta |
| 14 | Completar Orden | postgres | update en `orders` | corta |
| 15 | Orden en progreso | postgres | update en `orders` | corta |
| 16 | Set data | set |  | corta |
| 17 | Send Update Email | executeWorkflow | subflujo → **Send Email to User** | corta |
| 18 | Presupuesto Confirmado | set |  | corta |
