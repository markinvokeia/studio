# 09 · Multitenant (y el corte a producción)

Objetivo: **una sola base y una sola API para todos los clientes de Invoke IA**, con la información de cada uno separada por un id de cliente en cada tabla, en vez de un servidor, una base y un n8n por cliente. Es la **prioridad** (decisión D11 de [11](11-decisiones-y-riesgos.md)).

## 1. Cuándo: el corte a producción es el paso a multitenant

Producción cambia una sola vez por cliente, cuando todo está migrado y probado en DEV (D4). Ese mismo corte carga al cliente en la base multitenant, con la conversión de ids ([4](#4-ids)) y de fechas ([12](12-modelo-de-fechas.md)). Así hay **una** migración de datos por cliente, no dos.

- **Desde el primer módulo:** el backend recibe `ctx.tenant_id` en cada request y cada job, los repositorios filtran por tenant, el token lleva `tid` y los tests de aislamiento corren con dos tenants. En DEV hay un solo tenant real.
- **Durante la fase 1 (en DEV):** las revisiones de Alembic agregan `tenant_id` con valor por defecto, `created_by`/`updated_by`/`created_at`/`updated_at` donde falten y las zonas horarias. No cambian el comportamiento para n8n de DEV.
- **Fase 2 (preparación del corte):** RLS, conversión de PK a `bigint` y el script de carga por cliente, ensayado con copias anonimizadas.
- **Fase 3 (corte):** cliente por cliente.

### Clientes grandes con servidor propio (D12)

Un cliente grande puede tener su propia instalación (misma composición: web, api, worker, Postgres, Redis) y, si lo necesita, una **rama** con su versión del código. Reglas:

- La base sigue siendo multitenant por diseño (un solo tenant adentro): el mismo esquema y las mismas revisiones de Alembic que `main`.
- La rama se rebasa sobre `main` en cada versión. Lo que se repite en dos ramas pasa a `main` como flag o hook.
- La suite de pruebas corre igual en la rama, más los tests propios del cliente.

## 2. Modelo

### Nombre

En el código y la base la entidad se llama **`tenant`** (tabla `tenants`, columna `tenant_id`), y en la interfaz «cliente de Invoke IA». Motivo: «cliente» ya se usa para pacientes en algunas pantallas, `clinic` es la configuración de la clínica (una fila por instancia), `clinics` y `sedes` son sucursales y `clinic_id` aparece en hooks. Un nombre propio evita confusiones en consultas y permisos. *(Decisión a confirmar, ver [11](11-decisiones-y-riesgos.md).)*

```sql
CREATE TABLE tenants (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug          text UNIQUE NOT NULL,        -- 'bracketsup', 'gomila' (hoy CLIENT_ID)
  name          text NOT NULL,
  status        text NOT NULL,               -- trial | active | past_due | suspended | cancelled
  timezone      text NOT NULL DEFAULT 'America/Montevideo',
  locale        text NOT NULL DEFAULT 'es',
  currency      text,
  plan_id       bigint, trial_ends_at timestamptz,
  settings      jsonb NOT NULL DEFAULT '{}', -- lo que hoy son variables de entorno por cliente
  created_at timestamptz, created_by uuid, updated_at timestamptz, updated_by uuid
);
CREATE TABLE tenant_domains (tenant_id bigint, host text UNIQUE);   -- app-bracketsup.invokeia.com
```

### Columnas en todas las tablas de negocio

| Columna | Tipo | Regla |
| --- | --- | --- |
| `tenant_id` | `bigint NOT NULL REFERENCES tenants` | La pone el repositorio desde el contexto; nunca viene del cliente |
| `created_at`, `updated_at` | `timestamptz NOT NULL DEFAULT now()` | `updated_at` por trigger (`set_updated_at`, que ya existe) |
| `created_by`, `updated_by` | `uuid REFERENCES users` | Desde el contexto; `stamp_actor_columns()` protege `created_by` |

Excepciones explícitas: catálogos globales que comparten todos (por ejemplo `permissions`, superficies dentales, tipos de evento de hooks), que no llevan `tenant_id` y que **solo Invoke IA** puede modificar. Cada tabla se clasifica en `global` o `tenant` en un archivo del repo, y un test verifica que toda tabla nueva esté clasificada.

### Usuarios

Un usuario pertenece a un tenant (`users.tenant_id`). El email es único **por tenant** (`UNIQUE (tenant_id, lower(email))`), porque la misma persona puede trabajar en dos clínicas. El login resuelve el tenant por el dominio (`tenant_domains`) o, si hay un dominio único, pidiendo elegir clínica cuando el email existe en varias. Los roles y permisos (`roles`, `role_permissions`, `user_roles`) son por tenant; `permissions` es global.

Los usuarios de Invoke IA (soporte) son un tipo aparte, con acceso a un tenant solo por una sesión explícita, registrada y con vencimiento («entrar como soporte en X»).

## 3. Aislamiento: dos capas

1. **En la aplicación:** el repositorio base agrega `tenant_id = :tid` a toda consulta (SQLAlchemy `with_loader_criteria` para el ORM; un helper obligatorio para el SQL nativo). Un lint impide consultar tablas `tenant` sin pasar por él.
2. **En la base (red de seguridad):** **Row Level Security** en todas las tablas `tenant`:

```sql
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON appointments
  USING (tenant_id = current_setting('app.tenant_id')::bigint)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::bigint);
```

La API se conecta con un rol **sin** `BYPASSRLS` y setea `app.tenant_id` con `SET LOCAL` en cada transacción (ya lo hace el `UnitOfWork`). Si un bug olvidara el filtro, la base igual no devuelve filas de otro cliente. Las tareas de plataforma (consolidación, reportes de Invoke IA) usan otro rol, aparte y auditado.

Las **funciones de la base** (`perio_exam_save`, `lab_order_save`…) se revisan: con `SECURITY INVOKER` respetan RLS; las `SECURITY DEFINER` deben filtrar por `current_setting('app.tenant_id')` explícitamente.

**Tests de aislamiento:** para cada endpoint, dos tenants con datos y un usuario de uno pidiendo ids del otro → 404. Corren en la CI desde la fase 1 (con dos tenants en la base de pruebas), no recién en la fase 2.

## 4. IDs

64 de las 88 tablas base tienen PK `INTEGER` serial: los ids **chocan** entre clientes. Opciones:

| Opción | A favor | En contra |
| --- | --- | --- |
| **A. Desplazamiento por tenant** en `bigint`: `nuevo_id = id + tenant_index × 10^10` | Determinístico y reversible; sin tabla de mapeo; las FKs se transforman con la misma fórmula; conserva el orden | Pasar `int` → `bigint` (reescribe las tablas grandes, en ventana); los ids que se ven en pantallas, URLs y PDFs cambian |
| B. PK compuesta `(tenant_id, id)` | Los ids no cambian | Todas las FKs pasan a ser compuestas; ORM y consultas más pesados; secuencias por tenant |
| C. Renumerar con tabla de mapeo | Ids compactos | Mapeo para todo lo externo; más difícil de verificar |
| D. Pasar a UUID v7 | Sin choques nunca más | El cambio más grande; el front usa ids numéricos en muchos lugares |

**Recomendación: A.** Las tablas con PK `uuid` (usuarios, y las 14 con `gen_random_uuid`) no cambian. Para lo que se ve afuera:

- **Numeración visible** (facturas, recibos, presupuestos, historias) ya usa `sequences` / `generate_sequence_value`, no el id: se mantiene **por tenant**.
- Los **ids que viajaron a sistemas externos** (eventos de Google Calendar con el id de la cita, enlaces enviados por correo o WhatsApp, `external_id` de integraciones) se guardan en una columna `legacy_id` y los endpoints públicos aceptan el id viejo durante un período, resolviéndolo con `(tenant, legacy_id)`.
- Las secuencias de Postgres arrancan por encima del máximo id ya transformado.

## 5. Consolidación de las bases

Por cliente, en orden: `test` → `clinicaimagen-test` → un cliente chico → el resto.

**A. Preparación del esquema (en DEV durante la fase 1, con revisiones de Alembic; en cada silo se aplica en el ensayo):**

1. Igualar el esquema con DEV (el diff de la fase 0).
2. Crear `tenants` con una fila, y `tenant_id` con `DEFAULT <id de ese cliente>` en todas las tablas `tenant` (sin cambiar nada más).
3. Agregar `created_by`/`updated_by`/`created_at`/`updated_at` donde falten.
4. Pasar las PK y FK `integer` a `bigint` donde haga falta (por tabla, en ventanas cortas o con columna nueva + backfill + cambio).

**B. Ensayo:** copiar el silo a una base de ensayo, aplicar la transformación de ids (opción A), cargarlo en una base multitenant de ensayo y correr las verificaciones (paso D). Se repite hasta que salga limpio, **para cada cliente**.

**C. Corte del cliente (ventana programada, de noche):**

1. Silo en solo lectura (la API del cliente en mantenimiento).
2. Volcado → transformación → carga en la base multitenant (en una transacción por cliente).
3. Verificaciones del paso D.
4. El dominio del cliente pasa a apuntar a la instalación multitenant. Se mantiene el silo apagado pero intacto **30 días** como vuelta atrás.

**D. Verificación:**

- Conteo de filas por tabla, igual antes y después.
- Suma de control por tabla (hash de las columnas de negocio, con los ids transformados).
- Integridad referencial completa (`NOT VALID` + `VALIDATE CONSTRAINT`).
- Las respuestas de una lista de endpoints clave (agenda del día, saldo de pacientes, caja, reportes del mes) iguales antes y después, comparadas con el mismo mecanismo de las doradas.
- Un recorrido E2E con un usuario del cliente.

### Lo que no está en la base

| Qué | Hoy | En multitenant |
| --- | --- | --- |
| Variables por cliente (`CLIENT_ID`, `YCLOUD_WHATSAPP_FROM`, `ALERT_SYSTEM_USER_ID`, zona horaria) | `.env` de cada instalación | `tenants.settings` |
| **Credenciales de integraciones** (Gmail, Drive, Calendar, WhatsApp, YCloud, API keys externas) | Credenciales de n8n por instancia | `tenant_integrations`, ver abajo |
| Textos propios del cliente (`src/messages/overrides/<cliente>`) | Se eligen por `NEXT_PUBLIC_CLIENT_ID` al construir | Se eligen por el tenant en tiempo de ejecución (mismo mecanismo de mezcla de `src/i18n.ts`) |
| Archivos (Drive del cliente, logo, firmas) | Carpetas y credenciales del cliente | Igual (cada tenant con su almacenamiento) o un almacenamiento común con prefijo por tenant |
| Licencias (`useLicenseStore`, límites de doctores, usuarios y pacientes) | Por instancia, cifradas en el front | **Plan y suscripción del tenant**, validados en el backend |
| Event Pusher | Ya recibe `client_id` | `tenant.slug` |
| Hooks por cliente | `hook_registry` con `clinic_id NULL` = toda la instalación | `hook_registry.tenant_id` |

### Credenciales de integraciones

`tenant_integrations (tenant_id, provider, config, secret_ciphertext, status, connected_by, connected_at)`. Los secretos van **cifrados** con cifrado de sobre: una clave por tenant, cifrada a su vez con una clave maestra que no está en la base (KMS del proveedor de nube, o `age`/libsodium con la clave en el gestor de secretos del servidor). El backend descifra en memoria solo al usar la integración y nunca devuelve el secreto por la API. Las conexiones OAuth (Gmail, Drive, Calendar) se rehacen una vez por cliente desde una pantalla de integraciones durante el corte.

## 6. Front e infraestructura

- **Un solo despliegue del front** para todos; el tenant sale del dominio (`app-<cliente>.invokeia.com` se mantiene vía `tenant_domains`) y la configuración pública se sirve por tenant (`/api/public/clinic` ya existe). `window.__INVOKEIA_RUNTIME_CONFIG__` se arma por tenant en el layout.
- **Una API** con varias réplicas, un worker y una base Postgres con réplica de lectura para reportes. Gotenberg compartido. Respaldos con PITR y prueba de restauración mensual (incluida la restauración de **un solo tenant** a una base aparte).
- **Límites por tenant** (pedidos, IA, almacenamiento) para que un cliente no afecte a los demás.
- **Baja de un cliente:** exportación completa de sus datos y borrado verificable (por `tenant_id`), con el plazo que fije el contrato.

## 7. Riesgos propios de esta fase

| Riesgo | Mitigación |
| --- | --- |
| Un cliente ve datos de otro | RLS + filtro en la app + tests de aislamiento desde la fase 1 |
| Un corte sale mal | Ensayo por cliente, verificación con sumas de control, silo intacto 30 días |
| Ids que cambian rompen enlaces viejos | `legacy_id` y resolución por `(tenant, legacy_id)` en lo público |
| Un cliente grande degrada a los demás | Límites por tenant, réplica de lectura para reportes, índices que empiezan por `tenant_id` |
| Reconectar OAuth de cada cliente | Pantalla de integraciones y guía; se hace en el mismo corte |
