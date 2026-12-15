# packages/permissions · catálogo de permisos

`catalog.json` asigna a cada código de permiso un **índice que no cambia nunca** (su posición en `codes`).
Con ese orden el token puede llevar los permisos como bitset: ~100 caracteres en lugar de ~12 KB (doc 03 §2).

- **Fuentes:** la tabla `permissions` de DEV (lo que los roles pueden tener) y `src/constants/permissions.ts`
  (lo que el front chequea).
- **Regenerar:** `pnpm api:perms`. Lee DEV en modo solo lectura, agrega al final los códigos nuevos, deja
  como retirados los que ya no están en ninguna fuente (su índice no se reusa) y sube `version` (el `pcv`
  del token). Genera también el enum `Perm` del backend (`apps/api/src/invokeia/core/security/perms.py`).
- **Verificar:** `pnpm api:perms --check` (sin base; corre en la CI y en la suite). Falla si el front usa
  un código que no está en el catálogo o si el enum no coincide con el JSON.
- **No editar a mano** ni reordenar: un índice cambiado le daría a un token permisos que no tiene.
