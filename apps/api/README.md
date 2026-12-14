# apps/api · backend de Invoke IA

Backend en Python (FastAPI) que reemplaza a los workflows de n8n **ruta por ruta**. Lo que ya está migrado
lo atiende Python; todo lo demás se reenvía a n8n sin cambios (gateway). El plan completo está en
[`docs/backend-migration/`](../../docs/backend-migration/README.md).

## Entorno local

```
navegador ──► front  http://localhost:3000   (pnpm dev:local)
                │  NEXT_PUBLIC_API_URL=http://localhost:8000  (lo único que cambia en el front)
                ▼
             backend http://localhost:8000   (pnpm api:dev)
                ├─ rutas migradas ─► Python ─► base de DEV (remota)
                └─ el resto ───────► n8n de DEV (remoto), tal cual
```

Lo único remoto es **la base de DEV** (y, mientras dure la migración, el n8n de DEV para lo no migrado).

### Primera vez

```bash
brew install uv                       # gestor de Python (instala Python 3.13 solo)
cd apps/api && uv sync                # dependencias
cp .env.example .env                  # y completar: DATABASE_URL (DEV), JWT_SECRET (el de n8n DEV)
```

### Todos los días

```bash
pnpm api:dev      # backend en :8000 con recarga automática
pnpm dev:local    # front en :3000 apuntando al backend local
pnpm dev          # (alternativa) front apuntando directo a n8n de DEV, como siempre
```

**Cómo ver qué atendió cada llamada:** en la pestaña Red del navegador, cada respuesta del backend trae
`X-Served-By: api` (Python) o `X-Served-By: n8n` (reenviada), y `X-Request-Id` para buscarla en los logs.

**Vuelta atrás sin tocar código:** `GATEWAY_FORCE_N8N="POST /api/auth/login,GET /auth/me"` en `.env`
manda esas rutas migradas de vuelta a n8n.

## Pruebas

| Comando | Qué prueba | Necesita |
| --- | --- | --- |
| `pnpm api:test` | Unitarias e integración (sin red; n8n simulado) | — |
| `pnpm api:parity` | **Paridad**: el mismo pedido a n8n de DEV y al backend local; misma respuesta (estado, tipo y cuerpo, o hash de los bytes) | `pnpm api:dev` levantado, red |
| `pnpm test:e2e:local` | Los E2E de Playwright de siempre, con el front apuntando al backend local | `pnpm dev:local` y `pnpm api:dev` |
| `pnpm api:check` | ruff (lint y formato) y mypy estricto | — |

### Paridad

Los casos están en `tests/parity/cases.py`. Cada uno es un pedido (método, ruta, cuerpo, query, con o sin
token del usuario E2E). El comparador:

- Compara estado HTTP, `content-type` y el cuerpo JSON campo por campo (o el hash si es binario).
- `volatile`: campos que cambian en cada llamada (un token recién firmado); se comparan solo por tipo.
- `intentional`: **diferencias a propósito** (por ejemplo, el login ya no devuelve el hash de la contraseña),
  cada una con su motivo. No cuentan como falla, pero quedan en el reporte, y si la diferencia declarada no
  aparece, el caso falla.
- Solo pedidos que **no escriben** en DEV, salvo casos que dejan la base como la encontraron.

`PARITY_LABEL=<etapa> pnpm api:parity` deja el reporte en `parity-reports/<etapa>.md` y `.json`. Cada
commit de la migración incluye su reporte, que además se copia a la planilla de seguimiento en la nube.

## Estructura

```
src/invokeia/
├── main.py            # app: rutas migradas bajo /webhook + ruta comodín del gateway al final
├── settings.py        # única lectura de variables de entorno
├── core/              # contexto del request, logs JSON, errores con la forma del front, base de datos
└── gateway/           # reenvío a n8n y middleware (request_id, X-Served-By, vuelta atrás)
tests/
├── unit/              # sin red
└── parity/            # n8n DEV ↔ local
parity-reports/        # un reporte por etapa (se versiona)
```
