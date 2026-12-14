<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Appointments

- **id n8n:** `kzVFncF3YyYlcNcrNbN3e` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Appointments.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 7
- **actualizado en n8n:** 2026-08-04T18:25:31.036Z

## Notas del flujo

> # Appointments Agent v2
> CU-01: Consultar agenda | CU-03: Crear cita | CU-05: Completar atención
> 
> ⚙️ CONFIGURACIÓN: Si la URL base del webhook no es http://localhost:5678/webhook ajustar la variable en los nodos 'Consultar API' y 'Ejecutar Accion'.
> 
> 🔒 El agente recopila TODOS los datos antes de llamar a cualquier API.
> Las operaciones de escritura requieren confirmación explícita del usuario.

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **M** · SQL 0 lee / 0 escribe · 0 code · flags: `HTTP_A_N8N` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 4 | Consultar API | toolHttpRequest | HTTP GET → n8n→n8n (HTTP a sí mismo) | corta |
| 5 | Ejecutar Accion | toolHttpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 6 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-5.6-luna | corta |
