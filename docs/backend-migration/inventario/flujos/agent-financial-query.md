<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Financial_Query

- **id n8n:** `invfjZVWuVd99Lrj40A0J` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Financial_Query.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 4
- **actualizado en n8n:** 2026-08-04T18:25:12.219Z

## Notas del flujo

> # Financial Query Agent\nCU-02: Consulta de deuda / estado financiero

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
