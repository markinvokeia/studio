<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# All Calendar Access for Users

- **id n8n:** `6Y52tsu1LkmZ85bi` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/All Calendar Access for Users.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 10
- **actualizado en n8n:** 2026-06-25T18:38:55.442Z

## Notas del flujo

> ## Calendar Users — Search
> 
> **GET** `/webhook/calendar_users/search`
> 
> Devuelve las asociaciones entre calendarios y usuarios (doctores con acceso).
> 
> **Query params (todos opcionales):**
> - `calendar_source_id`: filtra por calendario (modo CRUD — lista doctores con acceso).
> - `user_id`: filtra por usuario (modo workspace / form — lista calendarios accesibles).
> - _(sin params)_: devuelve TODAS las asociaciones (modo mapa doctor→calendarios del form de citas).
> 
> **Response 200:** array de filas con:

> ## Calendar Users — Upsert
> 
> **POST** `/webhook/calendar_users/upsert`
> 
> Reemplaza el conjunto completo de doctores con acceso a un calendario
> (DELETE de los actuales + INSERT de los enviados, en una sola sentencia atómica).
> 
> **Request body:**
> ```json
> {
>   "calendar_source_id": 12,
>   "user_ids": ["uuid-doctor-1", "uuid-doctor-3"]

## Entradas (2)

### POST `/calendar_users/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST calendar_users/upsert | webhook | POST /calendar_users/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extract Body | code | JS 960 chars | corta |
| 3 | Replace Access | postgres | SQL (escribe): `WITH input_list AS ( SELECT DISTINCT uid::uuid AS user_id` | corta |
| 4 | Respond 204 | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/calendar_users/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET calendar_users/search | webhook | GET /calendar_users/search · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Query1 | code | JS 705 chars | corta |
| 3 | Load Calendar Users | postgres | SQL: `SELECT cu.calendar_source_id::text AS calendar_source_id,` | corta |
| 4 | Respond 203 | respondToWebhook | responde json · HTTP 200 | corta |
