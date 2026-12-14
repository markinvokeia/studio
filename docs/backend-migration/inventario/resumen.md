<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Resumen del inventario

Fuente: `sync_workflows_invokeia/workflows` (255 archivos). Generado 2026-12-14.

## Workflows

| | Cantidad |
|---|---|
| Total | 255 |
| Archivados | 72 |
| No archivados | 183 |
| Activos | 161 |
| Nodos en activos | 4355 |
| Nodos Postgres en activos | 1057 |
| Nodos Code en activos (JS) | 675 (1095 k caracteres) |
| Nodos de IA (langchain/Gemini/OpenAI) en activos | 135 |

## Endpoints (webhooks de workflows activos)

| | Cantidad |
|---|---|
| Webhooks | 564 |
| Con JWT | 494 |
| Sin autenticación | 70 |
| Con chequeo de permiso en backend (llaman a *Check security*) | 2 |
| Rutas de `routes.ts` (constantes) | 529 |
| Con SQL interpolado (`{{ }}`) | 49 |
| Con 2+ escrituras (necesitan transacción) | 40 |
| Con una escritura que ignora errores | 191 |
| Que llaman a n8n por HTTP | 3 |
| Con IA | 9 |
| Respuesta = último nodo | 165 |
| Complejidad S / M / L / XL | 436 / 93 / 30 / 5 |

## Nodos Postgres (activos)

| | Cantidad |
|---|---|
| Total | 1057 |
| Con `continue on fail` | 526 |
| Con reintento | 2 |
| Con `{{ }}` dentro del SQL | 90 |
| Con BEGIN/COMMIT explícito | 2 |

## Por módulo (webhooks activos)

| Módulo | Ola | Webhooks | S/M/L/XL | Sin auth | Varias escrituras | IA |
|---|---|---|---|---|---|---|
| Autenticación y sesión | 1 | 9 | 4/4/1/0 | 4 | 0 | 0 |
| Licencias | 1 | 5 | 3/2/0/0 | 0 | 0 | 0 |
| Asistente, ayuda y voz | 2 | 15 | 7/6/2/0 | 0 | 0 | 3 |
| Configuración y catálogos | 2 | 87 | 82/5/0/0 | 5 | 2 | 0 |
| Usuarios, pacientes, roles y permisos | 3 | 51 | 47/2/2/0 | 3 | 1 | 1 |
| Reportes y panel gerencial | 4 | 26 | 25/1/0/0 | 0 | 0 | 0 |
| Agenda y citas | 5 | 54 | 35/13/5/1 | 6 | 10 | 0 |
| Historia clínica y módulos clínicos | 6 | 92 | 72/19/0/1 | 6 | 2 | 1 |
| Ventas, facturación, pagos y caja | 7 | 81 | 65/11/5/0 | 1 | 8 | 0 |
| Alertas y notificaciones (incluye jobs) | 8 | 35 | 32/2/1/0 | 0 | 1 | 0 |
| Nóminas | 9 | 48 | 46/1/1/0 | 2 | 1 | 0 |
| Portal del paciente y endpoints públicos | 9 | 23 | 12/9/2/0 | 10 | 3 | 0 |
| Integraciones externas (API _external, WhatsApp) | 10 | 31 | 5/17/7/2 | 28 | 10 | 2 |
| Importaciones de datos | 10 | 3 | 0/0/3/0 | 2 | 1 | 0 |
| Agentes conversacionales (LLM) | 11 | 4 | 1/1/1/1 | 3 | 1 | 2 |

## Disparadores en segundo plano y canales

| Tipo | Activos | Inactivos |
|---|---|---|
| cron | 11 | 3 |
| chat | 1 | 1 |
| telegram | 1 | 0 |
| gmail | 1 | 0 |
| whatsapp | 1 | 0 |
| postgres | 1 | 0 |
| manual | 1 | 7 |

Crons activos: Alert Clean Logs Scheduler (Everyday) · Alert Instances (Every 5 minutes) · All Appointment Workflows (Every hour) · All Appointment Workflows (Schedule Trigger1) · BROU USD-UYU Exchange Rate (Gemini AI) (Everyday @ 7:50 AM) · Clean logs schedule (Everyday) · Reminders - workflows (Every 1 minute) · Reminders - workflows (Every day at 03:15) · Sync Github Repository (Sync Everyday @ 6:00 AM) · Whats App (Schedule Trigger) · Whats App (Handoff Auto-Return Trigger)
