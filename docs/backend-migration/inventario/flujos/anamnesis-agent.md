<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Anamnesis Agent

- **id n8n:** `XdtDqTUJiVFb4zxD` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Anamnesis Agent.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 29
- **actualizado en n8n:** 2026-05-18T18:02:20.008Z

## Notas del flujo

> ## Anamnesis Agent
> Pendiente
> Remover las que ya estaban guardadas

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **XL** · SQL 2 lee / 5 escribe · 6 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Anamnesis Session Agent | agent | agente/cadena LLM | **sigue** |
| 3 | Google Gemini Chat Model | lmChatGoogleGemini | modelo models/gemini-3-flash-preview | corta |
| 4 | Postgres Chat Memory1 | memoryPostgresChat |  | corta |
| 5 | tool_get_patient_anamnesis | postgresTool |  | corta |
| 6 | tool_get_padecimiento | toolWorkflow | herramienta IA → **Agent_Padecimientos** | corta |
| 7 | tool_get_medicamento | toolWorkflow | herramienta IA → **Agent_Medicines** | corta |
| 8 | Check if Completed | if | decisión | corta |
| 9 | Try Again | set |  | corta |
| 10 | Procesar Datos | code | JS 1018 chars | corta |
| 11 | No Operation, do nothing | noOp |  | corta |
| 12 | Get Current Data | postgres | SQL: `SELECT json_build_object( 'alergias', (` | corta |
| 13 | Separar Alergias | code | JS 525 chars | corta |
| 14 | Separar Antecedentes Personales | code | JS 576 chars | corta |
| 15 | Separar Antecedentes Familiares | code | JS 612 chars | corta |
| 16 | Separar Medicamentos | code | JS 668 chars | corta |
| 17 | If4 | if | decisión | corta |
| 18 | If2 | if | decisión | corta |
| 19 | If1 | if | decisión | corta |
| 20 | If | if | decisión | corta |
| 21 | If3 | if | decisión | corta |
| 22 | Insertar o Actualizar Hábitos | postgres | SQL (escribe): `INSERT INTO habitos_paciente (paciente_id, tabaquismo, alcohol, bruxismo) VALUES (` | corta |
| 23 | Merge | merge |  | corta |
| 24 | Insertar Alergias | postgres | SQL (escribe): `INSERT INTO public.alergias_paciente (paciente_id, alergeno, reaccion_descrita) VALUES ('{{ $json.paciente_id }}', '{{ $json.alergeno }}', '{{ $json.reaccion_de` | corta |
| 25 | Insertar Antecedentes Personales | postgres | SQL (escribe): `INSERT INTO antecedentes_personales (paciente_id, padecimiento_id, comentarios) VAlUES (` | corta |
| 26 | Insertar Antecedentes Familiares | postgres | SQL (escribe): `INSERT INTO antecedentes_familiares (paciente_id, padecimiento_id, parentesco, comentarios) VALUES (` | corta |
| 27 | Insertar Medicamentos | postgres | SQL (escribe): `WITH medicamento_info AS ( SELECT` | corta |
| 28 | Respuesta Final | code | JS 287 chars | corta |
