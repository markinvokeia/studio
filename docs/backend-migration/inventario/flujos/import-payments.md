<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Payments

- **id n8n:** `jhXFFbt84va5YTalztb13` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Payments.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 9
- **actualizado en n8n:** 2026-04-13T21:58:20.639Z

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **M** · SQL 2 lee / 1 escribe · 4 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Buscar Paciente | postgres | SQL: `SELECT id FROM users WHERE LOWER(name) = LOWER($1) AND is_sales = true LIMIT 1` | corta |
| 3 | ¿Paciente Existe? | if | decisión | corta |
| 4 | Buscar Metodo Pago | postgres | SQL: `SELECT id FROM public.payment_methods WHERE LOWER(name) = LOWER($1) LIMIT 1` | corta |
| 5 | Error: No Patient | code | JS 246 chars | corta |
| 6 | Preparar Inserción | code | JS 727 chars | corta |
| 7 | Insertar Pago | postgres | SQL (escribe): `INSERT INTO payments (user_id, payment_method_id, amount, currency, created_at, notes, invoice_id) VALUES ($1::uuid, $2::int, $3::numeric, $4, $5::date, $6, nul` | **sigue** |
| 8 | Marcar Resultado | code | JS 482 chars | corta |
| 9 | Marcar error | code | JS 246 chars | corta |
