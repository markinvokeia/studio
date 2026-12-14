# 10 · Fase 3: autoregistro con período de prueba (y la puerta al cobro)

Objetivo: que una clínica interesada **se dé de alta sola**, use el sistema completo durante un período de prueba **configurable** (por ejemplo 7 o 10 días) y, al terminar, siga solo si paga. Requiere la fase 2: un cliente nuevo es una fila en `tenants`, no un servidor nuevo.

## 1. Recorrido

```
Landing «Probar gratis»
  └─► Formulario: clínica, país, especialidad, nombre, email, teléfono, contraseña (+ captcha)
        └─► Email de verificación (enlace firmado, 24 h)
              └─► Alta del tenant (job, en una transacción):
                    tenants (status = trial, trial_ends_at = now() + días de prueba)
                    dominio o subruta, zona horaria y moneda según el país
                    roles y permisos por defecto (seed_default_role_permissions)
                    catálogos iniciales según la especialidad (servicios, plantillas, secuencias de numeración)
                    usuario administrador
              └─► Entra a la app y arranca el onboarding guiado que ya existe
                  (asistente + recorrido de onboarding de knowledge/)
```

- **Plantillas de alta por especialidad** (odontología, estética, imagenología…): un JSON versionado con los catálogos y la configuración inicial. Es lo mismo que hoy se hace a mano al crear una instancia.
- **Datos de ejemplo opcionales** (pacientes y citas ficticias, marcados para borrar de un clic) para que la prueba no arranque vacía.
- **Importación** desde el sistema anterior (las importaciones de Odontosys y las generales de la ola 10) disponible desde el primer día.

## 2. Prueba configurable

| Configuración | Dónde | Por defecto |
| --- | --- | --- |
| Días de prueba | Configuración de plataforma; se puede cambiar por campaña o por tenant (extender una prueba) | 10 |
| Plan durante la prueba | `plans` | El plan completo, con límites de prueba (usuarios, pacientes, mensajes de WhatsApp, consumo de IA) |
| Gracia al vencer | Plataforma | 3 días en solo lectura |
| Retención si no paga | Plataforma | 60 días; después, exportación disponible y borrado |

### Estados del tenant

```
trial ──(paga)──────────────► active
  │                              │
  └─(vence)─► grace (solo lectura) ──(paga)──► active
                  │
                  └─(vence la gracia)─► suspended ──(retención)──► cancelled (datos exportables, luego borrados)
active ──(falla el cobro)──► past_due ──(reintentos agotados)──► suspended
```

- El estado se chequea en **cada request** (desde el contexto, con caché corta): `suspended` solo deja entrar a la pantalla de pago y a exportar; `grace` y `past_due` dejan leer y muestran el aviso; los jobs de un tenant suspendido no corren (salvo los de facturación).
- Los **límites** del plan (doctores, usuarios, pacientes) los aplica el backend: es la evolución del módulo de licencias (`useLicenseStore`), que hoy se valida en el navegador.
- **Avisos** por correo y en la app a D-3, D-1 y al vencer (jobs del tenant).

## 3. Abuso

- Captcha (Turnstile o hCaptcha) y límite de altas por IP.
- Una prueba por email, por teléfono verificado y por dominio de empresa.
- Envíos de WhatsApp y correo masivos **bloqueados durante la prueba** salvo a números verificados del propio equipo, para que nadie use la prueba para mandar spam.
- Límite de consumo de IA en prueba ([07](07-ia-y-agentes.md#36-presupuestos)).

## 4. Cobro (fase 4, se diseña ahora para no rehacer)

- Interfaz `BillingProvider` con suscripciones, cambio de plan, cobro recurrente, webhooks de estado y facturas. Proveedores a evaluar por mercado: **Mercado Pago** y **dLocal** para Uruguay y la región, **Stripe** donde esté disponible.
- Tablas `plans`, `subscriptions`, `subscription_invoices`, `payment_events` (con los webhooks del proveedor verificados por firma e idempotentes).
- Facturación electrónica de Invoke IA a sus clientes según el país (en Uruguay, CFE con un proveedor habilitado): integración aparte, no dentro del sistema de la clínica.
- Uso medido (mensajes de WhatsApp, consumo de IA) desde `ai_usage` y los registros de envío, para planes con excedentes.

## 5. Qué se reutiliza

| Ya existe | Se usa para |
| --- | --- |
| Asistente guiado y recorrido de onboarding | Los primeros pasos de la clínica nueva |
| `seed_default_role_permissions.sql` | Roles iniciales del tenant |
| Portal del paciente y reservas en línea | Viene incluido desde la prueba |
| Importaciones | Traer los datos del sistema anterior |
| Licencias (límites) | Límites por plan, ahora en el backend |
