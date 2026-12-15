# Suite de la migración · f0-feat0.9

- 2026-12-15 01:23 UTC · commit `ed16636c`

| Paso | Resultado | Segundos |
|---|---|---|
| sync | ok | 125 |
| check | ok | 0 |
| check-mypy | ok | 0 |
| unit | ok | 31 |
| front-unit | ok | 1 |
| client | ok | 1 |
| parity | ok | 9 |
| e2e | ok (solo fallas conocidas) | 942 |

**Paridad n8n ↔ local:** 19/19 iguales ([detalle](f0-feat0.9.md))

**E2E modo local:** 117 OK · 16 fallas (16 conocidas, 0 nuevas) · 13 omitidos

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

