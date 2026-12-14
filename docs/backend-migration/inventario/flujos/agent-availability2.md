<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Availability2

- **id n8n:** `6LtuEnP7i3mDNrQf` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Availability2.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 33
- **actualizado en n8n:** 2026-10-02T13:18:15.248Z

## Notas del flujo

> # Disponibilidad basada en tabla `appointments` (DB) — sin Google Calendar.
> ID = `calendar_source_id` (bigint).
> Doctor = `assignee_id` (uuid).
> 
> `mode: 'checkAvailability'` — prueba UN horario puntual (`startingDateAndTime`/`endingDateAndTime`).
> Cualquier otro valor de `mode` (usar `'listAvailability'` por convención) — `Check Mode1` salta directo a `Set_StartingDateAndTime` e ignora `endingDateAndTime`; ver nota abajo.

> ## Hay disponibilidad en algún consultorio: ahora resolvemos el doctor

> ## Disponibilidad confirmada (consultorio + doctor)

> ## Sin disponibilidad puntual, o `mode: 'listAvailability'` — listar huecos dentro de las 24h siguientes a `startingDateAndTime`
> Usa `durationInMinutes` como tamaño del slot. NO filtra por `doctorId` (el preferido solo se aplica en el chequeo puntual de arriba) — devuelve huecos de cualquier doctor disponible.
> Para "todo el día X", el llamador debe mandar `startingDateAndTime` = `${fecha}T00:00:00` como ancla (el bloque redondea hacia arriba a la hora en punto y arma la ventana de 24h desde ahí).

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 6 lee / 0 escribe · 11 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Get Active Calendars | postgres | SQL: `SELECT id, google_calendar_id, name, sede_id FROM public.calendar_sources` | corta |
| 3 | Get Appointments In Range | postgres | SQL: `WITH params AS ( SELECT` | corta |
| 4 | Code in JavaScript3 | code | JS 58 chars | corta |
| 5 | Code in JavaScript4 | code | JS 61 chars | corta |
| 6 | Merge1 | merge |  | corta |
| 7 | Check Mode1 | if | decisión | corta |
| 8 | Initialize Availability Check1 | code | JS 1515 chars | corta |
| 9 | Set_StartingDateAndTime | set |  | corta |
| 10 | Filter Available Calendars | code | JS 388 chars | corta |
| 11 | Get All Active Calendars | code | JS 45 chars | corta |
| 12 | Get Appointments In Range1 | postgres | SQL: `WITH params AS ( SELECT` | corta |
| 13 | Select Available Doctors | postgres | SQL: `WITH cfg AS ( SELECT 'America/Montevideo'::text AS clinic_tz,` | corta |
| 14 | If Slots Avail | if | decisión | corta |
| 15 | Code in JavaScript | code | JS 58 chars | corta |
| 16 | Code in JavaScript1 | code | JS 61 chars | corta |
| 17 | Code in JavaScript2 | code | JS 66 chars | corta |
| 18 | Get_Request_Doctor | postgres | SQL: `SELECT id, name, email FROM public.users` | corta |
| 19 | Merge | merge |  | corta |
| 20 | Search Doctors | postgres | SQL: `WITH params AS ( SELECT` | corta |
| 21 | Get_possible_schedules | code | JS 3554 chars | corta |
| 22 | Find Available Doctors | code | JS 1937 chars | corta |
| 23 | Send_possible_schedules | code | JS 100 chars | corta |
| 24 | Available Doctors | if | decisión | corta |
| 25 | Doctor Was Specified | if | decisión | corta |
| 26 | Is Available | if | decisión | corta |
| 27 | Calendar and Assigned Available Doctor | set |  | corta |
| 28 | Calendar and Specified Doctor Available | set |  | corta |
| 29 | Specified Doctor Unavailable | set |  | corta |
