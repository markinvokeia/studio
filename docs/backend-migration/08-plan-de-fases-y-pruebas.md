# 08 · Plan de fases y pruebas

## 1. Vista general

```
Fase 0  Preparación ─────────────► gateway delante de n8n, sin cambiar comportamiento
Fase 1  Migración por olas ──────► ola 1 … ola 11, página por página, cliente por cliente
        Apagado de n8n ──────────► 30 días sin tráfico → n8n en solo lectura → fuera
Fase 2  Multitenant ─────────────► una base y una API para todos los clientes
Fase 3  Autoregistro y prueba ───► alta sola, prueba de N días configurable
Fase 4  Cobro ───────────────────► suscripciones y medios de pago
```

Las correcciones urgentes de seguridad (U1–U8 de [03](03-seguridad.md#1-correcciones-urgentes-en-n8n-antes-de-migrar)) se hacen **en paralelo con la fase 0, en n8n**, y no esperan a nada.

## 2. Fase 0 · Preparación

| Entregable | Detalle |
| --- | --- |
| Correcciones U1–U8 | En n8n, con `pnpm n8n:dev`, verificadas en cada instancia |
| Monorepo | `apps/web` con historial, `apps/api` vacío, `packages/permissions`, CI por carpeta ([02](02-arquitectura-objetivo.md#1-monorepo)) |
| Inventario por instancia | Bajar los workflows de cada cliente (solo lectura) y comparar inventarios contra DEV. Lista de diferencias por cliente |
| Diff de esquema por instancia | Liquibase `diff` o `pg_dump --schema-only` normalizado contra DEV. Se igualan las bases antes de migrar |
| Núcleo del backend | `settings`, `RequestContext`, `UnitOfWork` con `SET LOCAL`, jerarquía de errores con la forma compatible, registro de ejecución (`exec_runs`, `exec_steps`), `core/compat`, logs JSON |
| Seguridad base | Verificación del JWT actual (mismo secreto que n8n), `require(...)`, `@public`, el test que exige que toda ruta declare permiso |
| Catálogo de permisos | `packages/permissions/catalog.json` con índices estables, generado desde la tabla `permissions` y `src/constants/permissions.ts`; genera el TS y el enum de Python. Un test verifica que la base, el front y el catálogo coincidan |
| Gateway en modo proxy | Todo a n8n, con registro de cada llamada. Se despliega primero en `test`, después en el resto |
| Infraestructura de pruebas | pytest + testcontainers con el esquema aplicado por Liquibase + datos semilla; grabador de respuestas doradas; corrida de los E2E contra el gateway |
| Generador de esqueletos | `tools/migration/scaffold <ruta>` lee la ficha del flujo y crea router, esquemas, servicio con un `step()` por nodo (con el nombre del nodo), test dorado vacío y test de permisos. Los ~440 endpoints S son muy parecidos: esto ahorra la mitad del tiempo |
| Llamadas internas de n8n | Los 25 nodos HTTP de n8n a n8n pasan a la URL del gateway ([05](05-compatibilidad-con-n8n.md#llamadas-que-no-pasan-por-el-front)) |
| Manejo global de 401 en el front | Requisito de U4 y del token con vencimiento |

**Sale de la fase 0 cuando:** el gateway lleva una semana delante de `test` y de un cliente real sin incidentes, y hay línea de base de latencia y errores por endpoint.

## 3. Fase 1 · Olas

Cada ola es un módulo (o dos chicos). Dentro de la ola se avanza **página por página**. El orden busca establecer los patrones con lo simple y dejar para el final lo que depende de todo lo demás.

| Ola | Módulos | Webhooks | Por qué en este orden |
| --- | --- | --- | --- |
| 1 | Autenticación, sesión, contraseñas, licencias | 14 | Todo lo demás depende del token nuevo (vencimiento, `pv`, `tid`, bitset) y de Argon2 |
| 2 | Configuración y catálogos; asistente de ayuda y voz | 102 | CRUD simple (82 de 87 son S): define los patrones, el generador y la capa de IA mínima |
| 3 | Usuarios, pacientes, roles y permisos | 51 | Habilita la administración de permisos nuevos que van a pedir las olas siguientes |
| 4 | Reportes y panel gerencial | 26 | Solo lectura: se valida en **shadow** con tráfico real |
| 5 | Agenda y citas (+ recordatorios, Google Calendar, secuencias de tratamiento) | 54 | Primer módulo con muchas escrituras encadenadas y jobs |
| 6 | Historia clínica y módulos clínicos | 92 | Mucho ya está en funciones de la base |
| 7 | Ventas, facturación, pagos, caja; correo, PDF y eventos | 81 + subflujos | El núcleo transaccional (reasignaciones, deshacer, cierre de caja, numeración) |
| 8 | Alertas y notificaciones; mantenimiento | 35 + crons | Dependen de citas y facturación |
| 9 | Nóminas; portal del paciente y públicos | 71 | Nóminas es autocontenido; el portal usa el token de paciente |
| 10 | Integraciones externas (`_external`, WhatsApp); importaciones | 34 | Cambian URLs en proveedores; dependen de citas y órdenes |
| 11 | Agentes conversacionales (*Main 2* y canales) | 4 + canales | Usan como herramientas los servicios de todas las olas anteriores |
| — | Apagado de n8n | — | 30 días con todo en `api`, crons en Python, n8n en solo lectura, después fuera. Los JSON quedan en `legacy/` |

### Procedimiento por página

Para cada página de la ola (por ejemplo `/sales/quotes`):

1. **Listar sus endpoints.** Los que llama la página y sus componentes (`inventario/permisos-por-endpoint.md`, columna «Archivos», más un `grep` de `API_ROUTES` en su carpeta). Anotarlos en `seguimiento.csv` con la página.
2. **Leer la ficha** de cada flujo (`inventario/flujos/…`): pasos, ramas, escrituras, *continue on fail*, subflujos y forma de la respuesta.
3. **Grabar las respuestas doradas** contra n8n en DEV (caso feliz, vacío, cada error, cada rama).
4. **Decidir el permiso** de cada endpoint ([03](03-seguridad.md#cómo-se-elige-el-permiso-de-cada-endpoint)). Si falta un permiso, migración de Liquibase + catálogo + `<Can>` en el front, asignado a los roles que hoy ven la pantalla.
5. **Implementar** con el generador de esqueletos: un `step()` por nodo, transacción, outbox, errores con código.
6. **Tests** (sección 4) en verde.
7. **DEV:** la ruta pasa a `api` en DEV; correr los E2E de esa página (`e2e/tests/<área>`) y probarla a mano.
8. **`test` y un cliente piloto:** `shadow` si es lectura, `canary` si es escritura (primero usuarios internos), después `api`.
9. **Resto de los clientes**, de a uno, mirando errores y latencia contra la línea de base durante una semana.
10. **Cerrar:** marcar en `seguimiento.csv`, y a las dos semanas sin vuelta atrás, desactivar el webhook en n8n.

### Definición de terminado (por endpoint)

- [ ] Responde igual que n8n (tests dorados en verde, normalizados).
- [ ] Declara su permiso (o `@public` con motivo) y lo cumple (401/403/2xx probados).
- [ ] Reglas por fila aplicadas donde correspondan.
- [ ] Una transacción; lo externo por outbox o job; cada *continue on fail* decidido.
- [ ] `step()` por nodo de la ficha; un error forzado queda en `exec_steps` en el paso correcto.
- [ ] Auditoría: `created_by`, `updated_by` y `audit_log.changed_by` probados.
- [ ] SQL solo con parámetros.
- [ ] Documentado en `n8n_map.py` (endpoint ↔ workflow ↔ nodos) y en `seguimiento.csv`.
- [ ] E2E de la página en verde contra el backend nuevo.

### Cuánto puede llevar (orden de magnitud)

Estimación inicial para calibrar después de la ola 2, con el generador de esqueletos y ayuda de Claude:

| Tamaño | Cantidad | Días por endpoint (incluye tests) | Días |
| --- | --- | --- | --- |
| S | 436 | 0,4 | ~175 |
| M | 93 | 1 | ~95 |
| L | 30 | 2,5 | ~75 |
| XL | 5 | 6 | ~30 |
| Fase 0 + núcleo + gateway | | | ~40 |
| Jobs, integraciones, IA y apagado | | | ~60 |
| **Total** | | | **~475 días-persona** |

Con dos personas a tiempo completo son unos **12 meses** de calendario; con tres, unos 8. El número más incierto es el de las olas 10 y 11 (WhatsApp y agentes). Se recalibra al cerrar las olas 2 y 5 con los días reales.

## 4. Estrategia de pruebas

| Tipo | Qué prueba | Cómo |
| --- | --- | --- |
| **Unitarias** | Reglas de negocio puras: montos, fechas, numeración, validaciones, `core/compat` | pytest, sin base |
| **Integración** | Servicios y repositorios contra Postgres real con el esquema de Liquibase | testcontainers; cada test en una transacción que se descarta; factories con datos mínimos |
| **Contrato (doradas)** | Misma respuesta que n8n y mismo estado de la base después | [05](05-compatibilidad-con-n8n.md#3-respuestas-doradas-golden-tests) |
| **Permisos** | Para cada ruta: sin token 401, sin permiso 403, con permiso 2xx; reglas por fila | Generadas desde `require(...)`; un usuario de prueba por permiso faltante |
| **Cobertura de permisos** | Ninguna ruta sin declarar; ninguna ruta del front sin decisión | Test sobre la app de FastAPI y `seguimiento.csv` |
| **Auditoría** | `created_by`/`updated_by`, `audit_log.changed_by` y `request_id` tras cada escritura | Helper `assert_audited(table, id, user)` |
| **Registro de ejecución** | Los nombres de `step()` cubren los nodos de la ficha; un error forzado marca el paso | Test que compara con la ficha + inyección de fallas |
| **Transacción** | Falla en el último paso → no queda nada escrito; outbox no sale | Inyección de fallas por paso (`fail_at="<nodo>"`) |
| **Jobs** | Idempotencia, lock, zona horaria del tenant, reintentos | Reloj simulado (`time-machine`) |
| **Seguridad** | Inyección SQL, tokens vencidos o revocados, límites de pedidos, subidas maliciosas | Casos fijos por tipo de parámetro |
| **E2E** | La app completa con el backend nuevo | Los specs de Playwright existentes, apuntando al gateway; se agregan los de permisos donde falten |
| **Carga** | Agenda, calendario, búsquedas de pacientes, reportes | k6 contra DEV con volumen de un cliente grande; comparado con la línea de base de n8n |
| **Shadow** | Lecturas con tráfico real | Diferencias en `gateway_shadow_diffs`; cero diferencias durante N días para pasar a `api` |

**Cobertura mínima:** 85 % de líneas en `modules/*/service.py` y 100 % de rutas con tests de permisos y doradas.

**Datos de prueba:** un snapshot de DEV sin datos personales reales (anonimizado con un script en `scripts/db/`) para las doradas; factories para los tests de integración.
