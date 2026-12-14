<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Importar desde Odontosys - All flows

- **id n8n:** `tbKCEM1l7LUGyzDf` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Importar desde Odontosys - All flows.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 121
- **actualizado en n8n:** 2026-08-07T19:16:55.749Z

## Notas del flujo

> # 5.- Importar Proveedores

> # 7.- Importar Categorias de Servicios/Tratamientos

> # 8.- Importar Servicios/Tratamientos

> # 9.- Importar Agenda
> - Analizar lo de la sede como lo queremos hacer (manual mejor? en la UI?) de momento una nueva columna id_sede para asociar la sede

> ## NO Importar este Doctores

> ## Importar CITAS Previas

> ## Importar CITAS

> # 2.- Importar pacientes

> # 13.- Importar presupuestos + facturas ventas (tratamientos)

> # 14.-  Importar pagos y asociar a tratamientos

> ## NO2.- Importar historial de sesiones clinicas

> # 3.- Enlazar grupos y pacientes

> # 1.- Importar grupos (grupos_pacientes) + crear doctores
> Cra el grupo y si es un doctor, también crea el doctor con el mismo external_id del grupo

> # 4.- Importar grupos_proveedores

> # 6.- Enlazar grupos y proveedores

> # 10.- Importar Citas Previas
> - La agenda creada, el paciente y el doctor también, son prerequisitos.

> # 11.- Importar Citas
> - La agenda creada, el paciente y el doctor también, son prerequisitos.

> # 12.- Importar historial sesiones clinicas
> - Doctores y pacientes creados

> ES NECESARIO??  ## Importar Historial

> ## ES NECESARIO?? Actualizar el Doctor Paciente para el historial

> ##  ES NECESARIO??  Actualizar Historial con Doctor ID

> # 15.- Importar Facturas de Proveedores (no importar en Brackets Up)

> # 16.- Importar Pagos de Proveedores (no importar en Brackets Up)
> Modificar el flujo para en vez de llamar al subflujo simplemente actualizar el pago y listo.
> Recordar sustituir variables: const API_BASE  y const API_TOKEN

## Entradas (1)

### manual: Clic to Import Manually

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Clic to Import Manually | manualTrigger |  | corta |

## Nodos sin conexión a una entrada (97)

Código muerto o desconectado: confirmar antes de migrar.

- Get row(s) in proveedores sheet (googleSheets)
- Postgres: Upsert servicio (postgres)
- Get row(s) in tratamientos sheet (googleSheets)
- Postgres: Upsert Categorias (postgres)
- Get row(s) in tratamientos sheet1 (googleSheets)
- If IMPORTE <> 0 (if)
- If IMPORTE <> 0. (if)
- Postgres: Calendar Sources (postgres)
- Get_rows_agenda (googleSheets)
- Get_id_doctor (googleSheets)
- Get row(s) in sheet (googleSheets)
- Insert rows in users_role (postgres)
- Get_all_grupos (googleSheets)
- Merge No Match (merge)
- Insert NO_DOCTOR users (postgres)
- Only numeric ID_DOCTOR (filter)
- Upsert doctor (postgres)
- Get_rows_Citas (googleSheets)
- Read_calendar_sources (postgres)
- Read_users (postgres)
- Get_grupos_with_agenda (googleSheets)
- Agg_grupos (aggregate)
- Transform_appointments (code)
- Postgres: Calendar Sources1 (postgres)
- Postgres: Calendar Sources2 (postgres)
- Get_rows_Citas1 (googleSheets)
- Read_calendar_sources1 (postgres)
- Read_users1 (postgres)
- Get_grupos_with_agenda1 (googleSheets)
- Agg_grupos1 (aggregate)
- Transform_appointments1 (code)
- Insert paciente (postgres)
- Insert rows in users_role1 (postgres)
- Get row(s) in grupo pacientes (googleSheets)
- Include doctor paciente (code)
- Get row(s) in historial3 (googleSheets)
- Postgres: Upsert sesión clínica2 (postgres)
- Aggregate3 (aggregate)
- Aggregate4 (aggregate)
- Merge1 (merge)
- Error1 (code)
- Upsert asociación grupo-paciente (postgres)
- 1. Upsert grupo (postgres)
- ¿Es doctor? (if)
- 2. Crear doctor + rol + asociar al grupo (postgres)
- Salida (objeto único) (code)
- Get row(s) in Grupo_De_Pacientes-sheet (googleSheets)
- Get row(s) in pacientes (googleSheets)
- Get row(s) in Grupos_Pacientes sheet (googleSheets)
- 1. Upsert grupo1 (postgres)
- Get row(s) in Grupo_De_Proveedores-sheet1 (googleSheets)
- Upsert Proveedor (postgres)
- Upsert asociación grupo-proveedor (postgres)
- Get row(s) in Grupos_Proveedores sheet (googleSheets)
- Get_citas_previas (googleSheets)
- Postgres: Crear Appointments (postgres)
- Postgres: Crear Appointments1 (postgres)
- Get_citas (googleSheets)
- Get_rows_historia (googleSheets)
- Asegurar usuario Sistema (000) (postgres)
- Asegurar usuario Sistema (000)1 (postgres)
- Postgres: Create_sesion_clinica (postgres)
- Get row(s) in historial (googleSheets)
- Postgres: Upsert sesión clínica (postgres)
- Get row(s) in historial1 (googleSheets)
- If (if)
- Select rows from a table (postgres)
- Update Doctor Paciente (googleSheets)
- Update Doctor Paciente1 (googleSheets)
- Get row(s) in historial2 (googleSheets)
- Postgres: Upsert sesión clínica1 (postgres)
- Get Pagos de Pacientes (googleSheets)
- Aggregate (aggregate)
- Get Tratamientos de Pacientes (googleSheets)
- Get Recibos de Tratamientos (googleSheets)
- Aggregate1 (aggregate)
- Aggregate2 (aggregate)
- Merge (merge)
- Asignaciones (code)
- Insert Pago/Prepago (postgres)
- Error2 (code)
- Postgres: Obtener facturas impagadas1 (postgres)
- Aggregate: Facturas1 (aggregate)
- Leer pago_a_proveedores (Google Sheets)1 (googleSheets)
- Asignación + Crear Pagos1 (code)
- Split: actualizaciones de pagos1 (code)
- Split: notas de facturas1 (code)
- Resumen Final1 (code)
- Postgres: Actualizar payments.external_id1 (postgres)
- Postgres: Actualizar invoices.notes1 (postgres)
- Get row(s) in Facturas de proveedores sheet (googleSheets)
- Postgres: Upsert factura proveedor1 (postgres)
- Upsert Quotes With Lines (postgres)
- Confirm Quote + Order + Invoice (booked) (postgres)
- ¿Es Estado 1? (if)
- Get row(s) in tratamientos y presupuestos sheet (googleSheets)
- Error (code)
