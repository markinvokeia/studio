# apps/dental3d

Servicio del visor dental 3D: API (`/dental3d/v1`) y worker. Las reglas del módulo, la
arquitectura y las etapas están en [docs/dental3d/README.md](../../docs/dental3d/README.md).

## Levantarlo en local

```bash
cd apps/dental3d
cp .env.example .env               # y completar JWT_SECRET (el de n8n del entorno al que apunta el front)
uv sync                            # API (sin torch)
uv sync --group processing         # además, el worker con segmentación (torch + nnU-Net)

python3 ../../scripts/db/clone-dev-local.py --confirm              # base local en Docker (ver abajo)
uv run python -m dental3d.db                                       # migraciones (también al arrancar la API)
uv run uvicorn dental3d.main:app --port 8010 --reload              # API: http://localhost:8010/dental3d/docs
uv run python -m dental3d.worker                                   # worker (otra terminal)
```

En el front: `NEXT_PUBLIC_DENTAL3D_API_URL=http://localhost:8010` (por defecto ya apunta ahí).

## Base local: una copia de DEV

Esta rama no usa DEV. `scripts/db/clone-dev-local.py --confirm` copia DEV (solo lo lee) a la base `invokeia_local` de un Postgres 17 en
Docker, en `127.0.0.1:5434`, y le agrega una doctora local y el caso de ejemplo («Elena Vidal Prieto»). Las tablas `dental3d_*`
viven solo ahí. Al volver a correrlo se traen los datos nuevos de DEV: los estudios 3D se conservan, pero lo editado en local en
las tablas de DEV se pierde.

La copia tiene datos de pacientes: no se comparte y solo escucha en este equipo.

`dev/clinic_api.py` hace de backend de la clínica sobre esa base (inicio de sesión, pacientes, odontograma, periodontograma y
estética), con las mismas funciones SQL que usan los flujos de n8n. El resto de las pantallas sale vacío.

```bash
cd apps/dental3d && uv run python dev/clinic_api.py              # http://127.0.0.1:8020
NEXT_PUBLIC_API_URL=http://127.0.0.1:8020 pnpm dev               # el front, en la raíz
```

Se entra con un usuario de DEV y su clave, o con `demo@example.com` / `demo`. El caso está en
`/es/dental3d/00000000-0000-4000-8000-00000000d3d0`.

Para que se procesen segmentaciones, medidas y sugerencias tiene que correr el worker: `uv run python -m dental3d.worker`.
Los escaneos de la paciente de ejemplo se arman con `dev/preparar_escaneo.py` desde un caso de Easy Align, que ya trae los dientes
separados, y se suben desde su ficha. Son de una persona real: quedan en `data/` y no se comparten.

Los hallazgos de ejemplo se cargan (y se rehacen) con:

```bash
docker exec -i invokeia-visor-db-1 psql -U visor -d invokeia_local < dev/hallazgos-caso.sql
```

## Pruebas

```bash
# Una base aparte: los tests borran y recrean las tablas dental3d_* de la que se les dé
docker exec invokeia-visor-db-1 createdb -U visor dental3d_test        # solo la primera vez
DENTAL3D_TEST_DATABASE_URL="postgresql://visor:$(sed 's/.*=//' .data/local-db.env)@127.0.0.1:5434/dental3d_test" uv run pytest
uv run ruff check src tests
```

`tests/test_isolation.py` hace cumplir la regla del módulo: las migraciones solo crean o tocan
objetos `dental3d_*`.

## Migraciones

`migrations/NNNN_AAAAMMDD_nombre.sql`, numeradas desde 0001. `python -m dental3d.db` aplica las
pendientes, cada una en su transacción, y las anota en `dental3d_schema_version`. Mientras la
rama no se integre se aplican solo en la base local; llevarlas a DEV necesita la confirmación del usuario.
