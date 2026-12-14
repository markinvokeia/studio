<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Send Email

- **id n8n:** `D9eorK93mFaLkKnM` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Send Email.json`
- **módulo:** Correo, documentos y eventos (ola 7) · **nodos:** 13
- **actualizado en n8n:** 2026-10-19T19:11:00.318Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 0 lee / 0 escribe · 0 code · flags: `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Call 'Build Email' | executeWorkflow | subflujo → **Build Email** | corta |
| 3 | Success? | if | decisión | corta |
| 4 | Edit Fields | set |  | corta |
| 5 | Split Out | splitOut |  | corta |
| 6 | Loop over emails | splitInBatches |  | corta |
| 7 | Sucess Response | set |  | corta |
| 8 | Has attachement? | if | decisión | corta |
| 9 | Set base64 | set |  | corta |
| 10 | Send email | gmail | Gmail | **sigue** |
| 11 | Convert to File | convertToFile |  | corta |
| 12 | Error Responses | set |  | corta |
| 13 | Send email with attachement | gmail | Gmail | **sigue** |
