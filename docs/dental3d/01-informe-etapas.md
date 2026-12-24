# Informe de las etapas 0 a 4 y 6

21/12/2026, rama `viewer-unified`. Caso usado: `data/caso-ejemplo` (CBCT pre de la muestra
`CBCTDentalSurgery` de 3D Slicer, 360 × 360 × 330 a 0,5 mm, con brackets; STL de Easy Align de
otro paciente; STL sintético generado desde el propio CBCT).

## Etapa 0: base

**Hecho:** plan en el repo, reglas de aislamiento, inventario de Easy Align con licencias, caso de
ejemplo convertido a DICOM y scripts de inspección y conversión (`scripts/dental3d/`).

**Queda:** un caso real (CBCT y STL del mismo paciente, cerca en el tiempo).

## Etapa 1: visor unificado

**Hecho**
- Servicio `apps/dental3d` (FastAPI) con tablas `dental3d_*` y migraciones propias. Un test hace
  cumplir que las migraciones solo tocan objetos `dental3d_`.
- Subida de STL y DICOM (carpeta o .zip), con anonimización por el perfil básico de PS3.15 y UIDs
  nuevos. El volumen se guarda como int16 en LPS.
- Visor en `/[locale]/dental3d/[patientId]`:
  - volumen 3D (MIP o superficie) y cortes axial, coronal y sagital con ventana;
  - contorno de los STL sobre cada corte y capas con visibilidad y opacidad;
  - alineación por 3 o más pares de puntos, con vista previa; el servidor recalcula la matriz y la
    guarda en un historial que solo crece.
- Bloque «Modelos 3D y tomografías» en la pestaña de archivos del paciente. Es la única
  integración: la galería actual no cambió.

**Probado:** 22 tests del servicio (API, anonimización, geometría del volumen, matriz recuperada con
error menor a 1e-6 mm), typecheck y lint del front.

**Falló o es limitado**
- No hubo un segundo estudio real alineado a mano: los STL disponibles son de otro paciente.
- Los STL de 1,7 millones de triángulos se dibujan enteros, sin copia reducida.
- La ruta no usa códigos de permiso (crearlos tocaría las tablas existentes): entra cualquier
  usuario con sesión.

## Etapa 2: segmentación del CBCT

**Hecho**
- Operación `segment_cbct` del worker, con la cola en Postgres y un proceso hijo por trabajo.
- Pesos DentalSegmentator v1.0.0 (CC BY 4.0): maxilar, mandíbula, dientes y canal.
- Separación de dientes sin el metal (umbral adaptativo y unión de regiones chicas) y numeración
  FDI **estimada** por posición.
- Una malla por diente y por estructura, que el especialista confirma o rechaza.

**Medido con el caso**
- 26 dientes: 11 a 16, 21 a 26, 31 a 37 y 41 a 47.
- Tiempo: de 2,5 a 5 min de modelo con la GPU del Mac (`DENTAL3D_DEVICE=mps`).
- Memoria: pico de 3 GB.
- La arcada inferior sale limpia. En la superior, el 11 absorbe parte del 12 y los segundos
  molares quedan unidos a los primeros o no están.

**Queda**
- Medir en CPU, que es lo que tendrá el VPS: tiempo y si alcanza la memoria.
- Dice contra un especialista en casos propios.
- Pesos con FDI por diente (ToothFairy2) para no depender de la numeración por posición.

## Etapa 3: registro automático

**Hecho**
- Operación `register_auto`.
  - Inicio: la última alineación guardada o los centros de corona por FDI (STL con el FDI en los
    bytes de atributo).
  - Ajuste: ICP punto a plano recortado.
  - Salida: error por diente (RMS y percentil 95) y marca por error alto o por metal.
- Revisión de la propuesta en el visor.
- Generador de STL sintético con verdad conocida (`python -m dental3d.processing.synthetic`).

**Medido**
- Tests sintéticos: menos de 0,15 mm y 0,3° desde una arcada numerada, y menos de 0,25 mm y 0,5°
  desde una alineación manual imperfecta. Un diente movido 1,5 mm queda marcado.
- Con el STL sintético del caso: 0,004 mm y 0,003°. Es el límite superior de la precisión, porque
  sale de las mismas mallas.

**Queda**
- Medir con un STL real del mismo paciente.
- Umbral de error definido con el especialista (hoy 0,5 mm).
- Numerar STL reales: sin numeración, el registro necesita una alineación manual previa.

## Etapa 4: raíces y medidas

**Hecho:** operación `measure_roots`.
- Eje del diente y cresta por contacto óseo. La raíz se guarda como malla.
- Medidas:
  - largo de raíz desde la cresta;
  - distancia entre raíces vecinas, o solape;
  - hueso vestibular y lingual a mitad de raíz;
  - distancia del ápice al canal.
- Cada medida va con valor ± margen y un nivel de confianza. El margen suma el vóxel, la confianza
  de la segmentación, el metal y el error de registro del STL en ese diente.

**Medido con el caso:** 114 medidas, plausibles.
- Largo de raíz desde la cresta: de 9,4 a 14 mm.
- Ápice al canal: de 1,9 a 2,9 mm en molares inferiores y de 16 a 17 mm en incisivos.
- Entre raíces: de 0,5 a 4 mm.
- Hueso: 1,4 mm de promedio por vestibular y 2,0 mm por lingual.
- Confianza baja en casi todo, por los brackets.

**Queda**
- Comparar contra mediciones de un especialista.
- Colisiones de raíces bajo las poses de un plan (`plan.json`).
- Corrección manual de la raíz.

## Etapa 5: hallazgos sobre la imagen

**Hecho**
- Hallazgos por diente, con tipo, lugar, origen, estado, autor, revisor e historial de cambios.
- Marcar tocando un corte, un diente en 3D o un escaneo STL. El número de diente se propone solo y se puede corregir.
- Capa en los cortes y en el 3D de todos los módulos con dientes, con filtro por tipo.
- Sugerencias a partir de las medidas, sin IA: cercanía al canal, pérdida ósea y diente retenido.
- Confirmar, rechazar, corregir, volver a revisión y pasar al odontograma como propuesta.
- Lo confirmado entra en «Para atender» y en la ficha del diente.

**Medido con los dos CBCT de prueba:** 5 sugerencias. En el primero, los cuatro molares inferiores cerca del canal (de 1,9 a
2,9 mm, con margen de 1,4 mm por el metal). En el segundo, un tercer molar superior rodeado de hueso, que es la misma región
chica y dudosa que ya estaba anotada. Ninguna de pérdida ósea. No hay especialista que las haya validado.

**Queda**
- **Detección automática de caries y lesiones:** depende de elegir proveedor comercial o modelo propio. Hoy no hay ningún
  modelo conectado; la tabla y el visor ya aceptan ese origen.
- Los umbrales de las reglas son valores habituales, sin validar con un especialista.
- Cajas o máscaras en radiografías 2D: el visor no muestra radiografías todavía.
- Los permisos se controlan en la pantalla; el servicio solo exige sesión, como en el resto del módulo.

## Etapa 6: odontograma, periodontograma y estética en el visor

**Hecho**
- Cuatro módulos en el mismo visor: modelos 3D, odontograma, periodontograma y estética.
- Un clic en un diente (3D, corte, gráfico, lista o barra de dientes) lo elige en todas las vistas.
- Odontograma y sondaje pintados sobre los dientes en 3D; comparación entre exámenes periodontales.
- Línea de tiempo común y ficha del diente con todo lo registrado y las medidas de raíz, con su margen.
- Registrar y editar abre las mismas hojas de la ficha del paciente.
- Paciente ficticia con el caso completo (`scripts/db/dev-seed-caso-3d.sql`) y API clínica local. La base es una copia
  de DEV en Docker: la rama no escribe en DEV.

**Probado** en el navegador con esa paciente: los cuatro módulos, fechas pasadas, comparación, cortes, apertura
desde la ficha del paciente, ventana de 820 px, paciente sin estudios y servicio 3D caído. No hay tests automáticos
del front.

**Falló y se corrigió**
- «Para atender» incluía dientes ya extraídos cuando el sondaje era anterior a la extracción.
- Si fallaba el servicio 3D se bloqueaba el visor entero, también lo clínico.

**Queda**
- **Numeración automática con piezas ausentes:** numera por posición y no deja lugar para los huecos. En el CBCT de
  prueba faltan los primeros molares inferiores, y lo que marca como 46/47 y 36/37 parece ser 47/48 y 37/38. Hasta
  corregirlo, el hallazgo de un diente puede dibujarse sobre su vecino.
- La paciente de ejemplo es ficticia y las imágenes son de otra persona, de 2015: la correspondencia entre lo clínico y
  el 3D solo sirve para probar la interfaz.
- Las sesiones de estética cerradas del caso no tienen consentimiento firmado: la firma es un archivo de Drive que el
  script no puede crear.
- Estética sobre el 3D: necesita un escaneo facial.
- Guía paso a paso del asistente para el visor (la ficha de la pantalla ya está).

### Rediseño de la interfaz (24/12/2026)

La primera versión mostraba todo a la vez y no se entendía. Se grabó un recorrido, se analizó y se rehízo la pantalla:
el detalle está en [02-analisis-ux.md](02-analisis-ux.md).

- Abre en «Resumen», con un solo panel, una leyenda por vista y lo técnico aparte, en «Imágenes».
- La paciente de ejemplo tiene ahora un escaneo de las dos arcadas con los dientes numerados.
- **Falló y se corrigió:** el servicio no devolvía la numeración que ya trae un STL si nadie la había calculado; dos números
  encimados no se leían; sin imágenes, «Imágenes» quedaba en negro.

## Cómo reproducirlo

Ver [apps/dental3d/README.md](../../apps/dental3d/README.md). En local, el visor del caso de ejemplo
está en `/es/dental3d/00000000-0000-4000-8000-00000000d3d0`.

## Segundo caso: CBCT Planmeca ProMax (Enhanced CT multi-frame)

Archivo único de 305 MB: 534 × 534 × 534 a 0,15 mm (campo de 80 mm), en HU. No cargaba porque el
servicio descartaba los multi-frame. Ahora se lee en 15 s, se guarda anonimizado y se segmenta en una
grilla de trabajo de 0,3 mm.

- **Segmentación:** 1 min de modelo con la GPU del Mac y pico de 2,9 GB. Salen 30 dientes: 11 a 18,
  21 a 28, 31 a 37 y 41 a 47.
- **Corrección de la separación:** la arcada inferior salía con los premolares partidos y la numeración
  corrida. Se agregó una regla: unir dos regiones que comparten más de 38 mm². Los trozos partidos
  compartían entre 42 y 53 mm²; los contactos reales, 32 mm² o menos.
- **Duda que queda:** una región chica (253 mm³) numerada como 18.
- **Medidas:** 130, con confianza alta o media y un margen medio de unos 0,6 mm (no hay brackets).
  Largo de raíz desde la cresta: de 6,9 a 17,7 mm, con promedio de 13,2.
