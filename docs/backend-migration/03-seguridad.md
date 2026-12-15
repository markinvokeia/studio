# 03 · Seguridad

Objetivo: **cada endpoint exige lo mismo que la pantalla que lo usa.** Si en la interfaz un usuario no ve el botón «Crear usuario», el `POST` que ese botón dispararía responde 403 aunque se llame a mano.

## 1. Correcciones urgentes (en n8n, antes de migrar)

La migración lleva meses. Estos puntos no pueden esperar y se arreglan en los workflows actuales, siguiendo el procedimiento de `pnpm n8n:dev` (CLAUDE.md). Primero hay que confirmar en cada instancia que el workflow es el mismo que en la copia de sync.

| # | Problema | Corrección en n8n | Esfuerzo |
| --- | --- | --- | --- |
| U1 | Recetas sin autenticación y con SQL interpolado: `GET /patient-prescriptions`, `POST …/upsert`, `DELETE …/delete` y lo mismo para `/prescription-templates` | Activar `jwtAuth` en los 6 webhooks y pasar el SQL a `queryReplacement` (`$1`, `$2`…) | Bajo |
| U2 | Datos de pacientes y citas sin auth: `/users/patients_noauth`, `/users/doctors_noauth`, `/users_appointments_noauth`, `/appointments/upsert_noauth`, `/appointments/delete_noauth`, `/appointments_availability_noauth` | Ver quién los usa (portal, landing, WhatsApp). Si es el portal, pasarlos al token del paciente; si es una integración, a API key. Si no los usa nadie, desactivarlos | Medio |
| U3 | Escritura sin auth: `/payroll/categories/upsert`, `/payroll/contracts/delete`, `/system/data-import`, `/create-payments-import`, `/cash-session/totales`, `/sesiones/attachments` | Activar `jwtAuth` | Bajo |
| U4 | El token no vence | En el nodo JWT de *User Login Workflow*, poner el vencimiento real (`exp`) en las opciones del nodo, no como claim. **Antes**, el front necesita un manejo global del 401 en `services/api.ts` (hoy no existe: solo lo tratan login y los formularios de contraseña), que cierre la sesión y lleve al login conservando la ruta | Bajo–medio |
| U5 | Herramientas del agente de WhatsApp sin firma (`/agent-tools/*`, `/wa-message-*`) | Header con secreto compartido (`X-Agent-Secret`) validado en el primer nodo, o *Header Auth* en el webhook | Bajo |
| U6 | La clave de licencias y la contraseña maestra viajan al navegador (`NEXT_PUBLIC_LICENSE_KEY`, `NEXT_PUBLIC_MASTER_SEC`): cualquiera puede descifrar y generar licencias | Mover la generación a un endpoint protegido. Hasta entonces, rotar las claves y no publicarlas en producción | Medio |
| U7 | Token de ejemplo y `user_id` fijo dentro de *Is Cash session active workflow* | Borrar el nodo de ejemplo y limpiar la copia de sync | Bajo |
| U9 | `GET /users` (n8n «Users Workflows», `SELECT * FROM get_users_filtered(...)`) devuelve a cualquier usuario logueado el **hash de la contraseña, el `password_setup_token` y `token_expiry`** de todos los usuarios. Con el token se puede fijar la contraseña de otra cuenta | Revisión de Alembic `0004` (la función deja de devolver esos campos; ni el front ni el workflow los usan), aplicada en `dev-migration`. **DEV sigue expuesto** hasta subir el workflow corregido (`n8n-workflows/users-workflows.json`, sin `SELECT *`), que espera la orden. En producción, el mismo SQL (`apps/api/migrations/sql/0004/upgrade.sql`) en cada cliente, y **rotar los tokens de primera contraseña vigentes** | Bajo |
| U8 | Las limpiezas diarias borran con la condición invertida (`fecha > NOW() + días`) y una de ellas lee el valor de la primera fila de `system_configurations`. Puede no borrar nada o borrar lo reciente, `audit_log` incluido | Revisar el valor en cada instancia; corregir a `fecha < NOW() - días`, filtrar por clave y **sacar `audit_log` de la limpieza** (la auditoría clínica no se borra por antigüedad) | Bajo |

### Estado de las correcciones urgentes (14/12/2026)

Prioridad acordada: **seguir con el plan de migración**; n8n se reemplaza al final, así que lo pendiente de acá se retoma después. Nada de esta lista está subido a n8n todavía: las copias corregidas están en `n8n-workflows/` (commits `6c56b059` y `fe033e82`) y en `.n8n/workflows/`.

| # | Estado | Commit | Qué falta |
| --- | --- | --- | --- |
| U1 Recetas | Corregido en local | `6c56b059` | Subir |
| U2 Públicos sin sesión | Corregido en local | `fe033e82` | Subir. Para producción, ver si alguna web externa usaba los `_noauth` cerrados |
| U3 Escrituras sin sesión | Corregido en local | `6c56b059` | Subir |
| U4 Token sin vencimiento | Front hecho (`f21fc151`); n8n en local | `6c56b059` | Subir **después** del front. Cambiar el secreto JWT de DEV (ver abajo) |
| U5 WhatsApp | Corregido en local | `fe033e82` | Crear en n8n la credencial *Header Auth* «Agent Tools Secret (U5)» (`X-Agent-Secret` + secreto) y poner su id donde dice `U5-PENDIENTE`; cargar `YCLOUD_WEBHOOK_SECRET` en `system_configurations` con el secreto del webhook de YCloud y probar con un mensaje real |
| U6 Licencias | **Parcial**: rutas de servidor `/api/license/{decode,unlock,generate}` | `b16a8fec` | Conectar la pantalla `/system/licenses` y `license-store` a esas rutas, sacar `licenseKey`/`masterSec` de `runtime-config` y del layout, renombrar las variables a `LICENSE_KEY` y `LICENSE_MASTER_SEC` (sin `NEXT_PUBLIC_`) y **rotar las dos claves** (ya estuvieron expuestas) |
| U7 Token de ejemplo | Corregido en local | `6c56b059` | Subir |
| U8 Limpiezas | Corregido en local | `6c56b059` | Revisar los días configurados en cada instancia antes de subir: en producción empieza a borrar lo viejo |
| U9 `GET /users` con hash y token | **Pendiente a propósito** | (`afff7e83` tiene el arreglo del workflow; revisión `0004` aplicada en `dev-migration`) | Subir el workflow sin `SELECT *` y vaciar los `password_setup_token` vigentes. Importa más por U10: con el token de primera contraseña filtrado se fija la contraseña de otro |
| U10 Contraseñas con `decode` (crítico) | Corregido en local | `6c56b059` | Subir: con un token armado a mano se cambia la contraseña de cualquiera por `/api/auth/recover/change` |
| U11 Logout que no revoca | Pendiente en n8n; **resuelto en el backend** (`f0-feat0.10`: las rutas `/v1` rechazan el token de `token_blacklist`) | — | El logout escribe en `token_blacklist`, pero ningún webhook la consulta (los webhooks validan el JWT solos). En n8n solo se mitiga con el vencimiento (U4); la revocación real llega con el login en Python (ola 1: `sid` + sesiones) |
| U12 Tokens reales en el repo | Pendiente | — | 62 JWT sin vencimiento (61 de un usuario, 1 de otro) dentro de 15 workflows de `n8n-workflows/` (datos de ejecuciones de ejemplo). Se invalidan **cambiando el secreto JWT** de la credencial «JWT Auth account» (cierra todas las sesiones de DEV) y sacando esos datos de los workflows | **El secreto actual es débil** (13 caracteres con un patrón adivinable; PyJWT avisa que HS256 pide al menos 32 bytes): el nuevo, de 32 bytes aleatorios o más.

Ya corregido y subido al repo (no depende de n8n): el **logout del front** borraba el token de `localStorage` recién cuando respondía el servidor (con la pantalla ya en el login); si el pedido no terminaba, el token quedaba guardado. Ahora la sesión local se borra en el acto y el aviso al servidor sale con el token capturado (`f0-feat0.10`). `/api/attachment-proxy` era un proxy abierto (SSRF), ahora solo acepta Google Drive (`f6f6714f`); `AuthContext` ya no desloguea ante un error de red (`f21fc151`).

**Orden de subida cuando se retome:** front (ya está) → U10 → U1, U3, U7 → U2 → U8 (revisando valores) → U5 (con la credencial y el secreto de YCloud) → U4 en n8n junto con el cambio de secreto JWT → U9.

## 2. Autenticación

### Contraseñas

Hoy: `SHA-256(password)` en base64, sin sal. El backend nuevo usa **Argon2id** (`argon2-cffi`, parámetros por defecto de OWASP) y migra sin pedirle nada a nadie:

1. Al hacer login se reconoce el formato guardado: si es el legado (base64 de 44 caracteres), se verifica con SHA-256; si es `$argon2id$…`, con Argon2.
2. Si el legado coincide, en la misma transacción se guarda el hash Argon2. A los 90 días, los usuarios que no entraron reciben un reseteo obligatorio y se borran los hashes legados.
3. Mientras n8n siga atendiendo el login, el login **se migra primero** (ola 1) para que n8n no tenga que entender Argon2. Los demás flujos de contraseña (*Change Password*, *Password Recovery*, *Set First Time Password*) se migran en la misma ola.

Se mantiene *Password strong validation* (las mismas reglas, en `core/security/passwords.py`) y se agregan límite de intentos por cuenta y por IP (bloqueo progresivo) y registro en `access_logs`.

### Token de acceso y de refresco

| Claim | Para qué |
| --- | --- |
| `sub` y `userId` | Id del usuario. `userId` se mantiene mientras n8n atienda rutas, porque los workflows leen `jwtPayload.userId` |
| `email` | Lo leen algunos workflows (*Validate User Token*) |
| `exp`, `iat`, `jti` | Vencimiento real, emisión e id único (para revocar) |
| `sid` | Sesión de login (para cerrar todas las sesiones de un usuario) |
| `tid` | Tenant. Desde el día uno, aunque sea un solo cliente |
| `roles` | Nombres de rol, para mostrar |
| `pv` | Versión de permisos del usuario (ver abajo) |
| `perms` | Permisos codificados como bitset (ver abajo) |

- **Acceso:** 30–60 minutos. **Refresco:** 7–14 días, rotativo (cada uso emite uno nuevo e invalida el anterior; si se reusa uno ya usado, se cierran todas las sesiones de ese `sid`).
- **Coexistencia con n8n:** mientras haya rutas en n8n, el token lo firma el backend nuevo con **el mismo secreto HS256** que tiene la credencial `jwtAuth` de n8n y con los claims que n8n lee (`userId`, `email`). n8n valida firma y `exp` con la librería `jsonwebtoken`, así que acepta el token nuevo sin cambios. Cuando n8n deja de atender rutas, se rota el secreto (o se pasa a EdDSA/RS256 con clave privada solo en el backend).
- **Revocación:** `token_blacklist` pasa a ser `auth_sessions` (sesiones y refresh tokens con estado). El logout revoca la sesión; el chequeo es por `sid` con caché corta en memoria.
- **Dónde vive:** hoy en `localStorage`. Primer paso: igual que hoy más el refresh token. Paso siguiente (cuando front y API compartan dominio, por ejemplo `app.<cliente>.invokeia.com` y `api.<cliente>.invokeia.com`): refresh token en cookie `HttpOnly; Secure; SameSite=Lax` y acceso solo en memoria, para que un XSS no pueda robar la sesión larga.

### Implementado en la Fase 0 (`f0-feat0.10`)

- El backend verifica el JWT que emite n8n con el mismo secreto (`JWT_SECRET`, credencial «JWT Auth account»). Solo HS256.
- **Vencimiento real** (diferencia a propósito con n8n, U4): con `exp`, manda `exp`; sin `exp` (los tokens de n8n de hoy), vence a `iat + expiresIn` (24 h) o a `JWT_LEGACY_MAX_AGE_HOURS`.
- **Permisos efectivos** desde la base, con caché de 30 s: unión de los roles con `user_roles.is_active`, y solo si `users.is_active`. n8n (*User Data*) no mira ninguno de los dos; con los datos de hoy el resultado es el mismo, y lo prueba la paridad (`tests/parity/test_auth_parity.py`: un token recién emitido por n8n DEV vale en el backend y los permisos y roles calculados sobre `dev-migration` son idénticos a los de `/auth/me`).
- **Logout:** el token en `token_blacklist` no vale en `/v1` (U11). Mientras el logout lo atienda n8n, la fila se escribe en DEV y no en `dev-migration`: en local, el backend no se entera de esos logouts hasta la ola 1.
- **Catálogo:** `packages/permissions/catalog.json`, versión 1, 579 códigos (los 577 de la tabla `permissions` más `NOTIFICATION_SETTINGS_VIEW_MENU` y `SEDES_VIEW_MENU`, que el front chequea pero no existen en la base: hoy nadie los tiene). Bitset listo (`core/security/bitset.py`, un admin entra en ~100 caracteres); el token con `perms`, `pcv` y `pv` lo emite el login de la ola 1, junto con `users.permissions_version`.
- **Regla por endpoint:** `require(...)`, `CurrentUser` o `@public(motivo)`. La app no arranca si un endpoint de `/v1` no declaró nada, y el OpenAPI muestra el permiso (`x-permissions`), el 401/403 o el motivo de lo público.

### ¿Todos los permisos en el token?

La idea es buena (el front y el backend preguntan lo mismo, sin ir a la base en cada request), pero hay que hacerla bien:

| Opción | Tamaño | Problema |
| --- | --- | --- |
| Lista de códigos (`["SALES_QUOTES_CREATE", …]`) | Un admin tiene cientos de los 475 códigos: **~10–12 KB** | Supera el límite habitual de cabeceras de Nginx (`large_client_header_buffers` de 8 KB) y viaja en cada request |
| Solo roles | Chico | El backend igual tiene que ir a buscar los permisos de cada rol |
| **Bitset sobre el catálogo** (recomendada) | 475 bits = 60 bytes = **~80 caracteres** en base64url | Necesita un catálogo con orden estable y versionado |

**Recomendación: bitset.** `packages/permissions/catalog.json` asigna a cada código un índice que no cambia nunca (los nuevos se agregan al final; los que se dan de baja quedan reservados). El token lleva `perms` (el bitset), `pcv` (versión del catálogo) y `pv` (versión de permisos del usuario).

- El **backend** decodifica el bitset una vez por request y `require(Perm.X)` es una operación de bits.
- El **front** puede seguir usando `/auth/me` (que devuelve la lista, como hoy) o decodificar el mismo bitset con el mismo catálogo.
- **Cambios de rol:** cuando se edita un rol o se le cambian roles a un usuario, se incrementa `pv` de los usuarios afectados (`users.permissions_version`). El backend compara el `pv` del token con el de la base (con caché de 30–60 s). Si cambió, responde **401 con `code: "PERMISSIONS_CHANGED"`** y el front refresca el token sin sacar al usuario. Así un permiso quitado deja de valer en menos de un minuto, sin esperar a que venza el token.

## 3. Autorización por endpoint

### La regla

Todo endpoint declara **qué permiso exige** o que es **público** (con motivo). Un test recorre las rutas de FastAPI y **falla la CI** si alguna no declaró nada. Así no se puede agregar un endpoint sin protección por olvido.

```python
@router.post("/users/upsert")
async def upsert_user(body: UserUpsertIn, ctx = Depends(require(Perm.USERS_CREATE, Perm.USERS_UPDATE, mode="any"))):
    ...  # y adentro: si body.id es None exige USERS_CREATE; si no, USERS_UPDATE

@router.get("/api/public/clinic")
@public(reason="Landing del portal del paciente, sin datos personales")
async def public_clinic(...): ...
```

### Cómo se elige el permiso de cada endpoint

Para cada endpoint, al migrarlo:

1. Se buscan las pantallas que lo llaman (`inventario/permisos-por-endpoint.md`, columna «Archivos»).
2. Se identifica el botón o la acción que lo dispara y el permiso que la pantalla chequea para mostrarlo (`hasPermission`, `<Can>`, `requiredPermission` del menú). Ese es el permiso del endpoint.
3. Si el mismo endpoint lo usan acciones con permisos distintos, se exige **cualquiera de ellos** (`mode="any"`), salvo que el cuerpo permita distinguir (crear contra editar).
4. Los endpoints de lectura que alimentan combos de otras pantallas (por ejemplo la lista de doctores en el formulario de cita) se protegen con el permiso de la pantalla **que los consume**, o con un permiso de lectura liviano si los usan muchas.
5. Si la pantalla no chequea nada (como `/cashier/sessions`), **se crea el permiso que falta** (revisión de Alembic + `packages/permissions` + `<Can>` en el front) y se asigna a los roles que hoy ven esa pantalla, para no quitarle acceso a nadie.
6. La decisión queda en la planilla (`seguimiento.csv`, columna `permiso_backend`) y en el código.

### Reglas por fila (no alcanza con el permiso)

Algunos datos dependen de **quién** es el usuario, no solo de qué puede hacer. Esas reglas van en `policies.py` de cada módulo y se aplican en el repositorio:

| Caso | Regla |
| --- | --- |
| Portal del paciente | El paciente solo ve y modifica lo suyo (sus citas, sus datos) |
| Doctores | Calendarios visibles según `can_browse_calendars` y los accesos de *All Calendar Access for Users* |
| Sedes | Si el usuario está limitado a ciertas sedes, los listados se filtran por ellas |
| Caja | Las operaciones de caja exigen una sesión de caja abierta del mismo usuario (*Is Cash session active*) |
| Datos clínicos | Lectura con permiso de historia clínica; cada acceso de lectura a la historia queda registrado (quién vio qué paciente) |

## 4. Endpoints sin usuario

Los 70 webhooks sin JWT se reparten en cuatro grupos y cada uno lleva su mecanismo:

| Grupo | Ejemplos | Mecanismo |
| --- | --- | --- |
| **Públicos de verdad** | `/api/auth/login`, recuperación de contraseña, `/api/public/clinic`, `/clinic/logo`, `/services/image`, `/services_noauth` | `@public`, límite de pedidos por IP, sin datos personales en la respuesta |
| **Portal del paciente** | `/api/auth/patient/*` (identificar, código, verificar, registrar) | Token de paciente (rol paciente, `tid`, `patient_id`) con alcance limitado; códigos de un solo uso con vencimiento e intentos máximos; captcha en el alta |
| **Enlaces firmados** | `/appointments/email-action_noauth`, reservas de órdenes | Token de un solo uso, firmado y con vencimiento en la URL. Se valida que la acción y el recurso coincidan |
| **Máquina a máquina** | `_external` (Laborarte, Brackets Up), `/agent-tools/*`, `/wa-message-*`, `/elevenlabs`, YCloud, `/api/public/patient-email-bounce` | API key por integración y por tenant (guardada como hash, con alcance de permisos), o **firma HMAC** del cuerpo cuando el proveedor la ofrece (WhatsApp Cloud, YCloud). Cada pedido queda en `external_api_log` (estándar de flujos externos) |

Lo que hoy es público y no tiene por qué serlo (U1–U3) deja de serlo.

## 5. Otras medidas

- **SQL siempre con parámetros.** El repositorio base no acepta texto armado; un lint (`ruff` + regla propia) prohíbe f-strings dentro de `text(...)`. Los 90 nodos con `{{ }}` se reescriben con parámetros.
- **Validación de entrada** con Pydantic en todos los endpoints (tipos, largos máximos, enums). Los campos desconocidos se ignoran (como hoy) pero se registran en DEV para detectar desajustes.
- **Subida de archivos:** tamaño máximo, tipo real (por contenido, no por extensión), nombres saneados y, si se suma, antivirus (ClamAV) para adjuntos de pacientes.
- **CORS** solo a los dominios del front del cliente. **Cabeceras de seguridad** en Nginx (HSTS, `X-Content-Type-Options`, `Referrer-Policy`).
- **Límite de pedidos** por IP en lo público y por usuario en lo caro (IA, exportaciones, PDFs).
- **Secretos** fuera del código y de los workflows: variables de entorno del backend y, en multitenant, credenciales de integraciones por tenant cifradas en la base (ver [09](09-multitenant.md#credenciales-de-integraciones)).
- **Datos personales en logs:** el registro de ejecución guarda entradas y salidas **con redacción** (contraseñas, tokens, documentos, teléfonos y datos clínicos enmascarados según una lista por esquema).
- **Licencias:** firma asimétrica (Ed25519). La clave privada queda solo del lado de Invoke IA y la instancia solo verifica. En multitenant se reemplaza por la suscripción del tenant.
- **Dependencias:** `pip-audit` y `pnpm audit` en la CI, Dependabot y versiones fijadas con `uv.lock`.

## 6. Cómo se prueba

Para cada endpoint migrado (ver [08](08-plan-de-fases-y-pruebas.md#5-estrategia-de-pruebas)):

1. **Sin token → 401.** Con token vencido → 401. Con token de otra firma → 401.
2. **Sin el permiso → 403**, con un usuario de prueba que tiene todo salvo ese permiso.
3. **Con el permiso → 2xx.**
4. **Reglas por fila:** un paciente no ve lo de otro; un doctor sin acceso no ve el calendario de otro.
5. **Inyección:** los parámetros de texto se prueban con valores maliciosos (`' OR 1=1 --`, etc.) sin efecto.

Los casos 1–3 se generan solos a partir de la declaración `require(...)` de cada ruta. Además, un test de cobertura compara la matriz endpoint → permiso con el inventario y falla si algún endpoint del front quedó sin decisión.
