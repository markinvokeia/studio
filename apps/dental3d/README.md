# apps/dental3d

Servicio del visor dental 3D: API (`/dental3d/v1`) y worker. Las reglas del módulo, la
arquitectura y las etapas están en [docs/dental3d/README.md](../../docs/dental3d/README.md).

## Levantarlo en local

```bash
cd apps/dental3d
cp .env.example .env               # y completar JWT_SECRET (el de n8n del entorno al que apunta el front)
uv sync                            # API (sin torch)
uv sync --group processing         # además, el worker con segmentación (torch + nnU-Net)

# Postgres propio del módulo en el puerto 5433 (no toca DEV)
PG=/opt/homebrew/opt/postgresql@17/bin
$PG/initdb -D .data/pg -U dental3d --auth=trust -E UTF8 --locale=C     # solo la primera vez
$PG/pg_ctl -D .data/pg -o "-p 5433 -k /tmp" -l .data/pg.log start
$PG/createdb -h localhost -p 5433 -U dental3d dental3d_dev             # solo la primera vez

uv run python -m dental3d.db                                       # migraciones (también al arrancar la API)
uv run uvicorn dental3d.main:app --port 8010 --reload              # API: http://localhost:8010/dental3d/docs
uv run python -m dental3d.worker                                   # worker (otra terminal)
```

En el front: `NEXT_PUBLIC_DENTAL3D_API_URL=http://localhost:8010` (por defecto ya apunta ahí).

## Pruebas

```bash
$PG/createdb -h localhost -p 5433 -U dental3d dental3d_test            # solo la primera vez
DENTAL3D_TEST_DATABASE_URL=postgresql://dental3d@localhost:5433/dental3d_test uv run pytest
uv run ruff check src tests
```

`tests/test_isolation.py` hace cumplir la regla del módulo: las migraciones solo crean o tocan
objetos `dental3d_*`.

## Migraciones

`migrations/NNNN_AAAAMMDD_nombre.sql`, numeradas desde 0001. `python -m dental3d.db` aplica las
pendientes, cada una en su transacción, y las anota en `dental3d_schema_version`. Para llevarlas a
DEV se usa el mismo comando con `DENTAL3D_DATABASE_URL` apuntando a DEV, siempre con confirmación.
