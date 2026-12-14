<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Providers Groups

- **id n8n:** `zQxmQqALICLdjZxQ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Providers Groups.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 28
- **actualizado en n8n:** 2026-11-16T13:01:41.608Z

## Entradas (9)

### POST `/grupo_proveedor`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /grupo_proveedor | webhook | POST /grupo_proveedor · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Grupo proveedor exists? | if | decisión | corta |
| 3 | Update grupo proveedor | postgres | update en `groups_prov` | **sigue** |
| 4 | Insert grupo proveedor | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/grupo_proveedor`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /grupo_proveedor | webhook | POST /grupo_proveedor · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Grupo proveedor exists? | if | decisión | corta |
| 3 | Update grupo proveedor | postgres | update en `groups_prov` | **sigue** |
| 4 | Insert grupo proveedor | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/grupos_proveedor`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /grupos_proveedor | webhook | GET /grupos_proveedor · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select grupos proveedor | postgres | SQL: `SELECT * FROM` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/grupo_proveedor`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /grupo_proveedor | webhook | POST /grupo_proveedor · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Grupo proveedor exists? | if | decisión | corta |
| 3 | Update grupo proveedor | postgres | update en `groups_prov` | **sigue** |
| 4 | Insert grupo proveedor | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/proveedor/grupos`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /proveedor/grupos | webhook | GET /proveedor/grupos · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select grupos del proveedor | postgres | SQL: `SELECT g.id,` | corta |
| 3 | OK Grupos | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/proveedor/grupos`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /proveedor/grupos | webhook | GET /proveedor/grupos · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select grupos del proveedor | postgres | SQL: `SELECT g.id,` | corta |
| 3 | OK Grupos | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/grupo_proveedor/proveedores`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /grupo_proveedor/proveedores | webhook | GET /grupo_proveedor/proveedores · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select proveedores del grupo | postgres | SQL: `SELECT u.id,` | corta |
| 3 | Build Proveedores Page | code | JS 216 chars | corta |
| 4 | OK Proveedores | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/grupo_proveedor/asignar`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | ADD /grupo_proveedor/asignar | webhook | POST /grupo_proveedor/asignar · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Asignar proveedores al grupo | postgres | SQL (escribe): `INSERT INTO public.group_provider (group_id, provider_id) SELECT $1::uuid, x` | corta |
| 3 | OK Asignar | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/grupo_proveedor/quitar`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | REMOVE /grupo_proveedor/quitar | webhook | POST /grupo_proveedor/quitar · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Quitar proveedores del grupo | postgres | SQL (escribe): `DELETE FROM public.group_provider WHERE group_id = $1::uuid` | corta |
| 3 | OK Quitar | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

## Nodos sin conexión a una entrada (7)

Código muerto o desconectado: confirmar antes de migrar.

- GET /grupo_proveedor (webhook)
- Select grupo proveedor (postgres)
- DELETE /grupo_proveedor (webhook)
- Delete grupo proveedor (postgres)
- SET /proveedor/grupos (webhook)
- Set grupos del proveedor (postgres)
- OK Set Grupos (respondToWebhook)
