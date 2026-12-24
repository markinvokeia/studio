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

## Probar el visor con el caso completo, sin DEV ni n8n

`dev/clinic_api.py` hace de backend de la clínica (inicio de sesión, odontograma, periodontograma y estética)
sobre una base local con las mismas funciones SQL que usan los flujos de n8n. Sirve para ver y editar en el visor el caso de
`scripts/db/dev-seed-caso-3d.sql` («Elena Vidal Prieto») sin tocar DEV.

```bash
# Solo la primera vez, desde la raíz del repo: esquema de DEV, mínimos y caso
$PG/createdb -h localhost -p 5433 -U dental3d clinica_caso
DB=postgresql://dental3d@localhost:5433/clinica_caso
git show origin/background-migration:apps/api/migrations/baseline/0001_dev_schema.sql | psql -q $DB
psql -q $DB -f apps/dental3d/dev/base-local.sql
psql -q $DB -f scripts/db/dev-seed-caso-3d.sql

cd apps/dental3d && uv run python dev/clinic_api.py              # http://127.0.0.1:8020
NEXT_PUBLIC_API_URL=http://127.0.0.1:8020 pnpm dev               # el front, en la raíz
```

Se entra con cualquier correo y contraseña. El CBCT y el STL se suben desde Pacientes → Archivos o con la API, a la paciente
`00000000-0000-4000-8000-00000000d3d0`, y se abren en `/es/dental3d/<paciente>`. Es solo para desarrollo: acepta a
cualquiera y por eso escucha únicamente en `127.0.0.1`.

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
