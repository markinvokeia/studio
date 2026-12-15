# Suite de la migración · f0-feat0.9-antes

- 2026-12-15 01:02 UTC · commit `6a466fe5`

| Paso | Resultado | Segundos |
|---|---|---|
| sync | salteado | - |
| check | salteado | - |
| check-mypy | salteado | - |
| unit | salteado | - |
| front-unit | salteado | - |
| client | salteado | - |
| parity | salteado | - |
| e2e | falla | 1393 |

**Paridad n8n ↔ local:** 0/0 iguales ([detalle](f0-feat0.9-antes.md))

**E2E modo local:** 115 OK · 18 fallas (16 conocidas, 2 nuevas) · 13 omitidos

## Fallas nuevas

- `tests/appointments/appointments.spec.ts:1322` Citas › Funcionalidades avanzadas › una nota recurrente manda la regla y pregunta el alcance al editar — Test timeout of 90000ms exceeded.
- `tests/auth/security.spec.ts:155` Sesiones y tokens › token no aparece en la URL en ninguna ruta de la app — Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:3000/cashier

## Fallas conocidas (preexistentes)

- `tests/appointments/appointments.spec.ts:223` Citas › Crear cita › Cancelar cierra el formulario sin crear cita — Preexistente (falla igual contra n8n): test del formulario de cita desactualizado respecto del front
- `tests/appointments/appointments.spec.ts:247` Citas › Crear cita › formulario muestra etiquetas de todos los campos requeridos — Preexistente (falla igual contra n8n): test del formulario de cita desactualizado respecto del front
- `tests/appointments/appointments.spec.ts:262` Citas › Crear cita › formulario muestra selector de presupuesto deshabilitado hasta elegir paciente — Preexistente (falla igual contra n8n): test del formulario de cita desactualizado respecto del front
- `tests/appointments/appointments.spec.ts:274` Citas › Crear cita › selector de calendario inicia con "Seleccionar Calendario" y conserva esa opción — Preexistente (falla igual contra n8n): test del formulario de cita desactualizado respecto del front
- `tests/appointments/appointments.spec.ts:291` Citas › CRUD de cita (con limpieza) › crear → verificar persistencia backend → limpiar — Preexistente (falla igual contra n8n): test del formulario de cita desactualizado respecto del front
- `tests/appointments/appointments.spec.ts:1482` Citas › Funcionalidades avanzadas › modo custom protege el cierre de pacientes y de la edición inline — Preexistente (falla igual contra n8n): test del formulario de cita desactualizado respecto del front
- `tests/appointments/appointments.spec.ts:1637` Citas › Funcionalidades avanzadas › botón "Nuevo" de presupuesto en formulario abre QuickQuoteDialog — Preexistente (falla igual contra n8n): test del formulario de cita desactualizado respecto del front
- `tests/auth/security.spec.ts:73` Control de acceso — usuario autenticado › rutas administrativas sensibles responden con control de acceso sin redirigir a error — Preexistente (falla igual contra n8n): la página sigue en Loading… cuando el test mide
- `tests/cashier/cashier.spec.ts:211` Caja — Cajas Registradoras Físicas › CRUD Punto de Caja (con limpieza) › Cancelar cierra el formulario — Preexistente (falla igual contra n8n): diálogo de caja registradora desactualizado
- `tests/cashier/cashier.spec.ts:224` Caja — Cajas Registradoras Físicas › CRUD Punto de Caja (con limpieza) › crear → verificar → editar → restaurar → eliminar — Preexistente (falla igual contra n8n): diálogo de caja registradora desactualizado
- `tests/clinic-catalog/catalog.spec.ts:66` Catálogo — Padecimientos › Crear padecimiento (con limpieza) › validación: nombre vacío muestra error — Preexistente (falla igual contra n8n): texto de validación o botón Cancelar desactualizado
- `tests/clinic-catalog/catalog.spec.ts:173` Catálogo — Medicamentos › CRUD Medicamento (con limpieza) › Cancelar cierra el formulario — Preexistente (falla igual contra n8n): texto de validación o botón Cancelar desactualizado
- `tests/clinic-catalog/catalog.spec.ts:180` Catálogo — Medicamentos › CRUD Medicamento (con limpieza) › validación: nombre genérico vacío muestra error — Preexistente (falla igual contra n8n): texto de validación o botón Cancelar desactualizado
- `tests/clinic-catalog/catalog.spec.ts:266` Catálogo — Condiciones Dentales › CRUD Condición Dental (con limpieza) › validación: nombre vacío muestra error — Preexistente (falla igual contra n8n): texto de validación o botón Cancelar desactualizado
- `tests/clinic-catalog/catalog.spec.ts:342` Catálogo — Superficies Dentales › CRUD Superficie Dental (con limpieza) › Cancelar cierra el formulario — Preexistente (falla igual contra n8n): texto de validación o botón Cancelar desactualizado
- `tests/clinic-catalog/catalog.spec.ts:349` Catálogo — Superficies Dentales › CRUD Superficie Dental (con limpieza) › validación: nombre vacío muestra error — Preexistente (falla igual contra n8n): texto de validación o botón Cancelar desactualizado

