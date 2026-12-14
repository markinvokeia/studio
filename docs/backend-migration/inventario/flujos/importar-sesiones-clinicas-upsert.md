<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Importar - Sesiones clínicas (upsert)

- **id n8n:** `BWeInuWY6Kf9tYcM` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Importar - Sesiones clínicas (upsert).json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 5
- **actualizado en n8n:** 2026-07-14T18:41:22.874Z

## Entradas (1)

### manual: Inicio Manual

Complejidad **M** · SQL 0 lee / 2 escribe · 2 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Inicio Manual | manualTrigger |  | corta |
| 2 | Asegurar usuario Sistema (000) | postgres | SQL (escribe): `INSERT INTO public.users (id, name, is_active, is_sales) VALUES ('00000000-0000-0000-0000-000000000000'::uuid, 'Sistema (Importación)', true, false)` | corta |
| 3 | Filas de sesiones (reemplazar por lectura de Excel) | code | JS 652 chars | corta |
| 4 | Upsert sesión clínica | postgres | SQL (escribe): `WITH input AS ( SELECT` | corta |
| 5 | Salida (objeto unico) | code | JS 354 chars | corta |
