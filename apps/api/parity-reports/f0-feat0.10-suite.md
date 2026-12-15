# Suite de la migración · f0-feat0.10

- 2026-12-15 13:23 UTC · commit `a495472d`

| Paso | Resultado | Segundos |
|---|---|---|
| sync | salteado | - |
| check | ok | 0 |
| check-mypy | ok | 1 |
| check-perms | ok | 0 |
| unit | ok | 36 |
| front-unit | ok | 1 |
| client | ok | 1 |
| parity | ok | 12 |
| e2e | reutilizado | - |

**Paridad n8n ↔ local:** 19/19 iguales ([detalle](f0-feat0.10.md))

**E2E modo local:** 41 OK · 1 fallas (1 conocidas, 0 nuevas) · 0 omitidos

## Fallas conocidas (preexistentes)

- `tests/auth/security.spec.ts:73` Control de acceso — usuario autenticado › rutas administrativas sensibles responden con control de acceso sin redirigir a error — Preexistente (falla igual contra n8n): la página sigue en Loading… cuando el test mide

