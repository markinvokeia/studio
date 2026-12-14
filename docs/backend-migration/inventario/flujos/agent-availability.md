<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Availability

- **id n8n:** `OHhrQfVCiIyS2G00` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Agent_Availability.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 22
- **actualizado en n8n:** 2025-10-23T19:08:35.000Z

## Notas del flujo

> # Se chequea primero que haya disponibilidad en algun calendario para el horario solicitado

> ## Hay Disponibilidad en los calendarios, buscar medicos disponibles

> ## Hay disponibilidad en el calendario y de medicos

> ## Unavailable slot of time or doctor
> **Suggest** new options

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 2 lee / 0 escribe · 4 code · flags: `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Get Active Calendars | postgres | SQL: `SELECT google_calendar_id, name FROM public.calendar_sources WHERE is_active = true;` | corta |
| 3 | Loop Over Items | splitInBatches |  | corta |
| 4 | Get Events per Calendar | code | JS 84 chars | corta |
| 5 | Get Calendar Events | googleCalendar | Google Calendar getAll | corta |
| 6 | Check Mode1 | if | decisión | corta |
| 7 | Initialize Availability Check1 | code | JS 1512 chars | corta |
| 8 | Filter Available Calendars | code | JS 395 chars | corta |
| 9 | If Slots Avail | if | decisión | corta |
| 10 | Search Doctors | postgres | SQL: `select * from users u where EXISTS (select 1 from user_roles ur where u.id = ur.user_id and ur.role_id = 2)` | corta |
| 11 | No Slots en el Calendario a esa hora, sugerir | noOp |  | corta |
| 12 | Find Available Doctors | code | JS 3609 chars | corta |
| 13 | Available Doctors | if | decisión | corta |
| 14 | Doctor Was Specified | if | decisión | corta |
| 15 | Is Available | if | decisión | corta |
| 16 | Calendar and Assigned Available Doctor | set |  | corta |
| 17 | Calendar and Specified Doctor Available | set |  | corta |
| 18 | Specified Doctor Unavailable | set |  | corta |
