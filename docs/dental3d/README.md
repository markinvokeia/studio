# Visor dental 3D (`dental3d`)

Módulo que muestra la boca en un solo visor: CBCT en DICOM, escaneos STL, segmentación del CBCT,
raíces y medidas, junto con el odontograma, el periodontograma y la estética. El número FDI del diente es la clave de todo. El plan completo está en
[PLAN.md](PLAN.md); este documento recoge cómo se implementa y las reglas del módulo.

Estado: prueba de concepto en la rama `viewer-unified`. Etapas 0 a 6 del plan; de la 5 falta la detección automática de lesiones (IA).

## Reglas de aislamiento

El módulo vive dentro del repositorio, pero no puede romper nada de DEV ni de ninguna integración.

| Pieza | Regla |
|---|---|
| Base de datos | La misma base de datos, **solo tablas nuevas** con prefijo `dental3d_`. Sin claves foráneas a tablas existentes: el servicio guarda el `patient_id` y lo trata como dato. No se altera ninguna tabla, vista ni función existente |
| Entorno | Mientras la rama no se integre, todo corre en local sobre una copia de DEV en Docker (`scripts/db/clone-dev-local.py`). DEV solo se lee para copiarlo: ni migraciones ni datos de esta rama van ahí |
| Migraciones | Carpeta propia: [`apps/dental3d/migrations/`](../../apps/dental3d/migrations), con numeración propia (`0001_AAAAMMDD_nombre.sql`) y tabla de control `dental3d_schema_version`. No van en `n8n_invokeia_deploy/migrations` |
| Backend | Servicio Python propio en [`apps/dental3d/`](../../apps/dental3d) (API y worker), bajo `/dental3d/v1`. No se crea ni se modifica ningún flujo de n8n. Del resto de InvokeIA solo usa el JWT que emite n8n, para saber quién es el usuario |
| Archivos | En el disco del servicio (`STORAGE_DIR`), no en Google Drive |
| Front | Código en `src/components/dental3d/`, `src/lib/dental3d/` y la ruta `/[locale]/dental3d/[patientId]`. Lo compartido solo se amplía: textos bajo `Dental3d`, rutas bajo `API_ROUTES.DENTAL3D` y un getter en `runtime-config` |
| Integración | Una sola: el bloque «Modelos 3D y tomografías» en la pestaña de archivos del paciente. Sube STL y DICOM al servicio y abre el visor con los elegidos ya cargados. La galería actual no cambia |
| Registros clínicos | El visor lee y guarda odontogramas, periodontogramas y sesiones de estética con los endpoints y las hojas que ya existen, y respeta sus permisos. No guarda copias ni tiene editores propios |
| Acceso | Por ahora, cualquier usuario con sesión. Más adelante se habilita por licencia |

Si algo exige tocar lo existente, se pregunta antes.

## Arquitectura

```mermaid
flowchart LR
  ficha["Pestaña de archivos<br/>bloque Modelos 3D"] --> visor["Visor /dental3d<br/>three.js"]
  ficha -- "subida STL / DICOM" --> api["apps/dental3d<br/>FastAPI /dental3d/v1"]
  visor -- "volumen, STL, matrices,<br/>mallas, medidas" --> api
  api --> pg[("Postgres<br/>tablas dental3d_*")]
  api --> disco[("STORAGE_DIR<br/>originales inmutables")]
  worker["Worker dental3d<br/>cola en Postgres"] --> pg
  worker --> disco
  worker --> nn["nnU-Net<br/>(CPU, GPU opcional)"]
```

- **Coordenadas:** con un CBCT de base, todo se dibuja en el espacio del paciente del DICOM (LPS, mm). También puede ser
  base un STL: entonces manda su propia orientación, no hay cortes ni raíces, y los demás STL se ubican o se alinean contra él
  (`src/lib/dental3d/scan-base.ts`). Cada STL tiene una
  matriz 4×4 que lo lleva de las coordenadas del escáner a ese espacio. La geometría original nunca
  se modifica.
- **Volumen:** el servicio lee la serie con pydicom, la anonimiza y guarda un volumen int16 con su
  geometría (`volume.json`). El visor lo baja una vez y arma los cortes y el 3D. Así el navegador
  no necesita decodificadores de DICOM.
- **Cola:** una tabla `dental3d_job` que el worker toma con `FOR UPDATE SKIP LOCKED`. No hace falta Redis.
- **Pasar a GPU:** solo cambia `DENTAL3D_DEVICE` (`cpu` o `cuda`).

## Etapas

| Etapa | Qué entrega | Cómo se prueba |
|---|---|---|
| 0 | Plan, inventario de Easy Align, licencias, caso de ejemplo y scripts | Informe del caso (`scripts/dental3d/inspect-case.py`) |
| 1 | Servicio, tablas, subida, visor con cortes y 3D, STL en la escena, alineación por puntos y matriz guardada | Tests del servicio. Recuperar una transformación conocida |
| 2 | Segmentación del CBCT en el worker: mallas por diente (FDI estimado), mandíbula, maxilar y canal | Mallas sobre el caso de ejemplo; tiempo y memoria medidos |
| 3 | Registro automático por diente con ICP y error por diente | STL sintético con transformación conocida |
| 4 | Corona más raíz y medidas (entre raíces, cortical, canal), siempre como estimación ± margen | Medidas sobre el caso; geometría sintética de distancia conocida |
| 5 | Hallazgos por diente sobre los cortes y el 3D, marcados a mano o sugeridos por las medidas, con revisión del especialista | Tests del servicio y paciente de ejemplo (`apps/dental3d/dev/hallazgos-caso.sql`) |
| 6 | Odontograma, periodontograma y estética como módulos del visor, sincronizados por diente y por fecha | Paciente de ejemplo `scripts/db/dev-seed-caso-3d.sql` sobre la API clínica local |

## Hallazgos sobre la imagen (etapa 5)

Tablas `dental3d_finding` y `dental3d_finding_event`; código en `processing/suggest.py`, `src/lib/dental3d/findings.ts` y
`src/components/dental3d/clinical/{use-image-findings.ts,image-findings.tsx}`.

- **Qué es:** una esfera en las coordenadas propias del estudio en el que se marcó, con diente FDI, tipo, origen, estado y nota.
  Si se marcó sobre un STL, se mueve con su matriz.
- **Origen:** `manual`, `measure` (reglas sobre las medidas) o `ai`. El tipo `ai` está previsto en la tabla y en el visor, pero
  todavía no hay ningún modelo que lo use.
- **Estado:** lo sugerido entra pendiente. Solo una persona lo confirma o lo rechaza, y lo rechazado no se vuelve a sugerir en ese
  estudio. Una sugerencia no se borra. Cada cambio deja una fila de auditoría con autor y fecha.
- **Reglas de `suggest_findings`** (corre sola después de `measure_roots`, o con «Sugerir»):
  - ápice a menos de 2 mm del canal, contando el margen;
  - cresta 1,5 mm o más por debajo de lo habitual en ese diente, ya descontado el margen (usa un alto de corona promedio);
  - canino o tercer molar rodeado de hueso.
- **En la imagen:** el color es el tipo, el borde punteado es «por revisar» y la opacidad baja con la confianza.
- **Al odontograma:** «Pasar al odontograma» abre una sesión nueva con la marca como propuesta. No se escribe nada hasta que la
  persona la confirma y guarda. Pérdida ósea, cercanía al canal y «otro» van como nota, porque no tienen una marca equivalente.
- **Permiso:** marcar y revisar pide, en la pantalla, el permiso de registrar odontogramas. El servicio todavía solo exige sesión.

## Módulos clínicos (etapa 6)

El código está en `src/components/dental3d/clinical/` y `src/lib/dental3d/clinical*.ts`.

- **Abre en «Resumen»:** los dientes por atender en color sobre el 3D y, al lado, la lista por urgencia. El porqué de esta
  organización está en [02-analisis-ux.md](02-analisis-ux.md).
- **Un solo estado** (`use-clinical-view.ts`): vista, fecha, diente y capas. El gráfico, el 3D, los cortes y la ficha del
  diente leen de ahí, así que no se desincronizan.
- **Línea de tiempo común:** elegir una fecha muestra cada módulo como estaba ese día.
- **«Para atender»:** hallazgos del odontograma y del sondaje, ordenados por urgencia. No es un diagnóstico: solo
  ordena lo que ya se registró.
- **Estética:** es un mapa 2D de cara y cuerpo. No se dibuja sobre el 3D porque no hay escaneo facial.
- **«Boca abierta»** (`open-mouth.ts`) gira cada arcada solo para mirarla; las marcas se guardan en el lugar real.
- **Un solo panel a la derecha:** la lista o la ficha del diente. Lo técnico (capas, encajar, segmentar) está en «Imágenes».
- **Atajos:** 1 a 5 cambian de vista, `/` busca un diente, las flechas pasan al vecino, `F` encuadra y Escape suelta.
- **Si el servicio 3D no responde,** los módulos clínicos siguen funcionando en 2D.

## Caso de ejemplo

`data/caso-ejemplo/` (fuera de git; ver su `LEEME.md`). Es un CBCT real de la muestra pública de
3D Slicer, convertido a DICOM con `scripts/dental3d/volume-to-dicom.py`, más STL de Easy Align.
**Los STL y el CBCT son de pacientes distintos**: la precisión del registro se mide con un STL
sintético generado desde el propio CBCT (`scripts/dental3d/build-synthetic-stl.py`).

## Cómo levantarlo en local

Ver [`apps/dental3d/README.md`](../../apps/dental3d/README.md).
