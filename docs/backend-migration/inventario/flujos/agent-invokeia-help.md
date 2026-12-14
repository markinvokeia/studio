<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_InvokeIA_Help

- **id n8n:** `ngck5pES799qNHlxvVCW1` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_InvokeIA_Help.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 5
- **actualizado en n8n:** 2026-12-01T13:22:07.900Z

## Notas del flujo

> # Invoke IA Help Agent v3.1
> Responde preguntas sobre cómo usar el frontend de Invoke IA.
> Siempre responde en JSON con { output, redirect }.
> Fix: siempre incluye f= cuando se menciona entidad. Fix: URL-encoding de params.

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **M** · SQL 0 lee / 0 escribe · 1 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Help Agent | agent | agente/cadena LLM | corta |
| 3 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 4 | Parse Agent Output | code | JS 1847 chars | corta |
