<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Perio Record

- **id n8n:** `lnXvcwekGbHmPugy` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Perio Record.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 21
- **actualizado en n8n:** 2026-11-05T20:16:08.136Z

## Notas del flujo

> ## Perio Record — periodontograma
> 
> Flujo NUEVO (no reemplaza nada). Requiere database/scripts/162 (periodontograma), 163 (diagnóstico) y 164 (cierre: factura y enmiendas).
> 
> Periodontogramas del paciente: piezas (estado, movilidad, furcas) y seis sitios por pieza (PS, MG, sangrado, supuración, placa). El estado, la completitud y los índices los calcula la base.
> 
> Errores: 'PERIO:<CODIGO>|<detalle>' ⇒ 400 { success:false, code, detail }.
> 
> Generado por scripts/n8n/generate-perio-record-workflow.mjs — no editar a mano.

## Entradas (6)

### GET `/perio/exams`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET perio/exams | webhook | GET /perio/exams · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | GET perio/exams · SQL | postgres | SQL: `SELECT public.perio_exams_list(NULLIF($1, '')::uuid) AS exams;` | **sigue** |
| 3 | GET perio/exams · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1222 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/perio/exams/save`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST perio/exams/save | webhook | POST /perio/exams/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST perio/exams/save · SQL | postgres | SQL (escribe): `SELECT public.perio_exam_save($1::jsonb, NULLIF($2, '')::uuid) AS exam;` | **sigue** |
| 3 | POST perio/exams/save · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1222 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/perio/exams/close`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST perio/exams/close | webhook | POST /perio/exams/close · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST perio/exams/close · SQL | postgres | SQL (escribe): `SELECT public.perio_exam_close(NULLIF($1, '')::bigint, NULLIF($2, '')::uuid) AS exam;` | **sigue** |
| 3 | POST perio/exams/close · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1222 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/perio/exams/delete`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST perio/exams/delete | webhook | POST /perio/exams/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST perio/exams/delete · SQL | postgres | SQL: `SELECT * FROM public.perio_exam_delete(NULLIF($1, '')::bigint, NULLIF($2, '')::uuid);` | **sigue** |
| 3 | POST perio/exams/delete · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1222 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/perio/exams/link-invoice`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST perio/exams/link-invoice | webhook | POST /perio/exams/link-invoice · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST perio/exams/link-invoice · SQL | postgres | SQL (escribe): `SELECT public.perio_exam_link_invoice(NULLIF($1, '')::bigint, NULLIF($2, '')::integer, NULLIF($3, '')::uuid) AS exam;` | **sigue** |
| 3 | POST perio/exams/link-invoice · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1222 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/perio/exams/amend`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST perio/exams/amend | webhook | POST /perio/exams/amend · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST perio/exams/amend · SQL | postgres | SQL (escribe): `SELECT public.perio_exam_amend(NULLIF($1, '')::bigint, $2, NULLIF($3, '')::uuid) AS exam;` | **sigue** |
| 3 | POST perio/exams/amend · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1222 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |
