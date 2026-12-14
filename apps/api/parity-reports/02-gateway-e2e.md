# E2E (Playwright) en modo local · 02-gateway

- Fecha: 2026-12-14 · front `pnpm dev:local` (localhost:3000) → backend local (localhost:8000) → n8n de DEV.
- En esta etapa **ninguna ruta está migrada**: el backend reenvía todo a n8n. Lo que se prueba es que el
  gateway es transparente para el front.

| Spec | Modo local | Contra n8n directo | Conclusión |
| --- | --- | --- | --- |
| `backend/gateway.spec.ts` (nuevo): en `/`, `/appointments`, `/patients`, `/sales/quotes`, `/config/clinics`, todas las llamadas pasan por el backend local, ninguna va directo a n8n, todas traen `X-Served-By` y ninguna da 5xx | 5/5 | No aplica | OK |
| `auth/login.spec.ts` | 22/22 | — | OK |
| `auth/security.spec.ts` | 15/16 | La que falla (`:73`, rutas administrativas) **también falla contra n8n directo** | Falla preexistente del test |
| `alerts/alerts.spec.ts` | 10/10 | — | OK |
| `cashier/cashier.spec.ts` | 12/17 | — | Las 5 fallas: un diálogo global tapa los clics (ver abajo) |
| `clinic-catalog/catalog.spec.ts` (hasta donde corrió) | 4/9 | — | Ídem |
| `appointments/appointments.spec.ts` (creación) | falla | **Falla igual contra n8n directo** | Ídem |

## Bloqueo de entorno en DEV

En la base de DEV hay una **«Solicitud de atención humana»** (traspaso a humano del agente de WhatsApp) sin
atender. El front la muestra como diálogo global sobre cualquier pantalla y tapa los clics de los tests de
formularios. Pasa igual con el front apuntando directo a n8n, así que no es del backend. Hasta resolverla,
los specs que abren formularios no se pueden usar como evidencia, en ningún modo.

## Otras pruebas de esta etapa

- Paridad n8n ↔ local: [02-gateway.md](02-gateway.md), **19/19 iguales** (incluido el binario del logo, con el mismo hash).
- Unitarias del gateway: 11/11 (`pnpm api:test`).
