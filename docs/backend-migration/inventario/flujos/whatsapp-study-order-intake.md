<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# WhatsApp - Study Order Intake

- **id n8n:** `4xw9aaT2yX021WW1` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/WhatsApp - Study Order Intake.json`
- **módulo:** Integraciones externas (API _external, WhatsApp) (ola 10) · **nodos:** 15
- **actualizado en n8n:** 2026-10-22T20:17:24.232Z

## Notas del flujo

> ## WhatsApp - Study Order Intake (generado)
> 
> **No editar a mano**: lo genera `scripts/n8n/generate-study-order-intake-workflow.mjs` a partir de `study-order-intake/intake-lib.mjs` (con pruebas).
> 
> **Entrada:** `intake_id`, `mode` (`extract` | `revalidate` | `compare` | `import`), `answers` (JSON).
> 
> **extract:** descarga los originales de Drive → modelo de visión con salida estructurada (ids de servicio = enum del catálogo) → validador determinista → guarda en `whatsapp_order_intakes`.
> **revalidate:** no llama al modelo; revalida la extracción guardada con las respuestas del usuario.
> **compare:** la orden ya está creada y llegaron más archivos: los lee todos y los compara con la orden sin modificarla (`unchanged` o derivación); la lectura queda en `extraction_meta.late_files`.
> **import:** orden subida desde Invoke (`channel = import`): lee y valida sin conversación; devuelve `order_payload` y `review_items` para el borrador (lo crea `Study Orders - Import`).
> 
> **El modelo solo transcribe.** Quién es el paciente, si el estudio existe y si hay que derivar lo decide el validador.

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **XL** · SQL 2 lee / 1 escribe · 7 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Load Intake Context | postgres | SQL: `SELECT i.id::text AS id, i.phone,` | corta |
| 3 | Needs Extraction? | if | decisión | corta |
| 4 | Split Files | code | JS 206 chars | corta |
| 5 | Reuse Saved Extraction | code | JS 240 chars | corta |
| 6 | Drive Download | googleDrive | Google Drive download | corta |
| 7 | Prepare Lookups | code | JS 1449 chars | corta |
| 8 | Build Vision Request | code | JS 75921 chars | corta |
| 9 | Lookup Patient Data | postgres | SQL: `WITH matches AS ( SELECT u.id, u.name, u.phone_number, u.identity_document` | corta |
| 10 | Vision Request | httpRequest | HTTP POST → api.openai.com | reintenta |
| 11 | Validate | code | JS 79775 chars | corta |
| 12 | Parse Extraction | code | JS 1067 chars | corta |
| 13 | Save Result | postgres | SQL (escribe): `WITH v AS ( UPDATE whatsapp_order_intakes` | corta |
| 14 | Format Result | code | JS 959 chars | corta |
