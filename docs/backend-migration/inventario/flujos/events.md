<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Events

- **id n8n:** `W5SZnwkaTigFrHO6` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Events.json`
- **módulo:** Correo, documentos y eventos (ola 7) · **nodos:** 2
- **actualizado en n8n:** 2026-06-30T19:36:33.770Z

## Entradas (1)

### subflujo: Event Push

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Event Push | executeWorkflowTrigger |  | corta |
| 2 | HTTP Request | httpRequest | HTTP POST → Event Pusher (SSE) | **sigue** |
