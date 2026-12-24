# Inventario de Easy Align y licencias

Revisión de `planificador-alineadores-poc` (solo lectura), del 21/12/2026. Criterio acordado: se
toma la idea y el método, **no se copia código**. Lo que se reutiliza se reescribe dentro de
`apps/dental3d` con la estructura de InvokeIA. Los pesos de iMeshSegNet son de uso no comercial
y solo se usan en desarrollo, hasta entrenar pesos propios.

## Piezas

| Pieza de Easy Align | Qué hace | Decisión | Dónde queda |
|---|---|---|---|
| `server/app/processing/toolkit.py` y `catalog.py` | Fachada con un método por operación y un catálogo único | Reescribir: solo la idea (una operación = una función con parámetros, salida y versión de motor) | `apps/dental3d/src/dental3d/processing/` |
| `engines/refinement.py` | Kabsch por dientes homólogos (FDI) e ICP | Reescribir para registrar STL contra CBCT | `processing/registration.py` (etapa 3) |
| `engines/axes.py` | Eje mayor y ápice estimado con largos de raíz de Ash y Nelson | Reescribir como respaldo cuando la raíz del CBCT no es confiable | `processing/roots.py` (etapa 4) |
| `engines/contacts.py` | Distancia entre vecinos; «dentro» estimado con la envolvente convexa | Reescribir: las raíces del CBCT son mallas cerradas y dentro y fuera es exacto | `processing/measures.py` (etapa 4) |
| `engines/imeshsegnet*.py`, `contours.py` | Segmentación por FDI de un STL | Más adelante, para numerar los STL. Pesos no comerciales: solo en desarrollo | No entra en las etapas 0 a 4 |
| `engines/base.py`, `production.py`, `cut.py`, `fairing.py`, `shapes.py` | Zócalo, bases, ahuecado, corte distal, corrección de formas | Fuera del alcance: producción de modelos | — |
| Worker Celery + Redis, auth, portal, almacenamiento cifrado, Alembic | Infraestructura de Easy Align | Fuera. El módulo tiene su cola en Postgres, el JWT de InvokeIA y migraciones SQL propias | — |
| `web/src/engine/Viewer.ts` (three.js) | Escena, selección y manipulador | Se usa la misma librería (three.js); el visor se escribe de cero | `src/components/dental3d/` |
| `web/src/core/{fdi,frames,pose,contacts}.ts` | FDI, marco del diente, pose y matriz, contactos | Para el planificador (después de la etapa 4) | — |
| Marca, pedidos, portal y textos de Easy Align | Producto de Easy Align | Fuera | — |

## Librerías del módulo

| Librería | Uso | Licencia |
|---|---|---|
| three.js | Escena 3D, STL, volumen | MIT |
| FastAPI, Uvicorn, Pydantic | API | MIT / BSD-3 |
| psycopg 3 | Postgres | LGPL-3.0 (se usa como librería, sin modificarla) |
| PyJWT | JWT | MIT |
| pydicom | Lectura y anonimización de DICOM | MIT |
| numpy, scipy, scikit-image | Cálculo, ICP, cubos marchantes | BSD-3 |
| trimesh | Mallas, distancias | MIT |
| PyTorch | Inferencia | BSD-3 |
| nnU-Net v2 | Segmentación del CBCT | Apache-2.0 |

## Modelos y datos de terceros

| Recurso | Uso | Licencia | Estado |
|---|---|---|---|
| DentalSegmentator v1.0.0 (Zenodo 10.5281/zenodo.10829675), pesos nnU-Net | Segmentación del CBCT: maxilar, mandíbula, dientes superiores e inferiores, canal | **CC BY 4.0** (campo de licencia del registro de Zenodo, verificado el 21/12/2026): admite uso comercial con atribución (Dot et al., 2024) | En uso. No numera por FDI: el módulo separa los dientes y estima la numeración por posición |
| ToothFairy2 (datos) | Entrenar pesos propios con FDI | CC BY-SA | Por confirmar si el share-alike alcanza a los pesos |
| iMeshSegNet (pesos Teeth3DS) | Numerar STL | CC BY-NC-ND 4.0 | Solo desarrollo |
| Muestra `CBCTDentalSurgery` de 3D Slicer | Caso de ejemplo | No declarada | Solo desarrollo, fuera de git |
| `caso-demo` (Mesh_Labeler) | Caso de ejemplo | No declarada | Solo desarrollo, fuera de git |
| Un caso de Easy Align (modelos iniciales, un par de arcadas) | Escaneo de la paciente de ejemplo, con `apps/dental3d/dev/preparar_escaneo.py` | Son dentaduras de un paciente real. No declarada | Solo desarrollo y solo en local: en `data/`, fuera de git, sin nombre |

Antes de producción: pesos propios o con licencia comercial confirmada, y revisión regulatoria del
plan (etapa 7).
