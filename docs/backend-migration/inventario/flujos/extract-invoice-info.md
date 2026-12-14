<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Extract invoice info

- **id n8n:** `cFPAZ3aIvcMruYrz` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Extract invoice info.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 9
- **actualizado en n8n:** 2026-10-06T16:36:20.760Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 0 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Check mimetype | switch | decisión | corta |
| 3 | Analyze PDF | googleGemini |  | corta |
| 4 | Analyze Image | googleGemini |  | corta |
| 5 | Error: File not supported | set |  | corta |
| 6 | Information Extractor | informationExtractor |  | **sigue** |
| 7 | Google Gemini Chat Model | lmChatGoogleGemini | modelo (por defecto) | corta |
| 8 | OK: Data | set |  | corta |
| 9 | Error: Not data | set |  | corta |
