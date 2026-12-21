# Plan técnico: visor dental unificado (DICOM, STL y hallazgos)

19 dic 2026 · @Mark

## Objetivo y alcance

Un solo visor muestra el estado completo de la boca: corona (STL del escaneo intraoral), raíz y hueso (CBCT en DICOM), hallazgos, odontograma y periodontograma. El número FDI del diente es la clave que enlaza todo.

- Un único sistema de coordenadas, el del paciente en el DICOM, para STL y CBCT.
- La IA sugiere y el especialista confirma: solo lo confirmado entra en la historia clínica.
- Las medidas de raíz se muestran como estimaciones, con su margen de error.
- Prioridad: primero la fusión STL + DICOM con raíces (etapas 1 a 4), después las capas de hallazgos.

## Etapa 1: visor unificado DICOM + STL

El visor carga el DICOM y el STL en la misma escena, con alineación manual como respaldo permanente.

- Cargar la serie DICOM con Cornerstone3D o VTK.js: cortes axial, coronal y sagital, más volumen 3D.
- Cargar el STL en la misma escena y transformarlo al espacio del paciente. El DICOM trae coordenadas en milímetros; el STL no trae georreferencia.
- Alineación manual con 3 o 4 puntos homólogos, con control de transparencia entre capas.
- Guardar la matriz de transformación 4x4 de cada estudio.
- Anonimizar los metadatos del DICOM antes de guardarlo o enviarlo a otro servicio.

Criterio de listo: dos estudios reales alineados a mano y visibles en cortes y en 3D.

## Etapa 2: segmentación del CBCT

Un servicio aparte con GPU recibe la serie DICOM y devuelve mallas 3D. No conviene correrlo en el navegador.

- Modelo: nnU-Net entrenado con [ToothFairy3](https://ditto.ing.unimore.it/toothfairy3) (532 volúmenes CBCT, 77 clases). ToothFairy2 ya incluye dientes con numeración FDI, mandíbula, canales alveolares inferiores y senos maxilares.
- Salida: máscaras convertidas a malla (marching cubes) por diente con raíz, más mandíbula, canal del nervio y seno.
- Ejecución asíncrona con cola de trabajos y resultados guardados.
- Antes de entrenar, verificar la licencia de los datos y de los pesos para uso comercial. Verificar también si existen pesos ya entrenados con una licencia utilizable: si no los hay, entrenar el modelo requiere GPU por unas horas, aunque sea una sola vez.

Criterio de listo: Dice contra segmentación manual de un especialista en al menos 20 casos propios.

## Etapa 3: registro automático por diente

Cada diente del STL se empareja con el diente del CBCT que tiene el mismo número FDI.

- Alineación inicial con los pares de dientes (centroides y ejes).
- Refinamiento con ICP sobre la corona, que es la parte visible en ambos estudios, y ajuste global robusto con todos los dientes.
- Mostrar el error residual en milímetros por diente. Si supera el umbral, marcarlo y pedir corrección manual.
- Casos difíciles: artefactos metálicos (coronas, implantes, brackets), dientes ausentes y CBCT de baja resolución.

Criterio de listo: error de registro dentro de un umbral definido con el especialista (valor por definir).

## Etapa 4: modelo con raíces

A cada corona del STL se le une su raíz segmentada, y el planificador de alineadores mueve el diente completo como un cuerpo rígido. Este es el mayor riesgo técnico del plan.

- Nuevas medidas: colisión raíz con raíz, distancia de la raíz a la cortical vestibular y lingual, grosor del hueso alveolar, distancia al canal alveolar inferior y al seno.
- Reutilizar el cálculo de colisiones actual, extendido a las mallas de raíz.
- La calidad de la raíz depende de la resolución del CBCT, de los artefactos metálicos y del apiñamiento. Mostrar las medidas como estimaciones, con indicador de confianza.
- Permitir que el especialista corrija la raíz a mano.

Criterio de listo: medidas de raíz comparadas con las de un especialista en casos reales, con el error documentado.

## Etapa 5: capas de hallazgos

Cada hallazgo es un registro enlazado a un diente, que se dibuja como capa activable sobre los cortes y el 3D.

| Campo | Contenido |
| --- | --- |
| Diente | Número FDI |
| Tipo | Caries, caries profunda, lesión periapical, diente impactado, pérdida ósea |
| Origen | IA (modelo y versión) o manual |
| Confianza | Score del modelo; no es una probabilidad calibrada |
| Ubicación | Caja o máscara 2D en la imagen, o región 3D |
| Estado | Pendiente, confirmado o rechazado |
| Revisión | Especialista y fecha |

Fuentes de detección:

- Proveedor comercial por API: [Pearl](https://www.dentistrytoday.com/?p=131671), [Overjet](https://www.drbicuspid.com/dental-business/regulatory-updates/article/15774427/overjet-gets-fda-nod-for-cbct-assist) y [Diagnocat](https://www.accessdata.fda.gov/cdrh_docs/pdf25/K252934.pdf) tienen clearance de la FDA. Falta confirmar si ofrecen API, precio y disponibilidad en la región.
- Modelo propio en panorámicas: ajustar con [DENTEX](https://dentex.grand-challenge.org/data/), que tiene 1005 radiografías completamente etiquetadas con cuatro hallazgos. Es pequeño: sirve para prototipo, no para producción.
- CBCT: mediciones automáticas (nivel óseo, distancia al nervio) derivadas de la segmentación de la etapa 2.

La opacidad de cada capa puede variar con la confianza, y el color con el tipo de hallazgo. Calibrar el score con casos reales de las clínicas antes de mostrarlo como porcentaje.

## Etapa 6: odontograma y periodontograma en el mismo visor

El odontograma y el periodontograma dejan de ser pantallas aparte y pasan a ser vistas del visor, en un panel lateral o como capas.

- Un clic en un diente, en el 3D, en un corte o en el odontograma, selecciona el mismo FDI y sincroniza todo: corona, raíz, hallazgos, bolsas periodontales e historial.
- Los datos periodontales (profundidad de sondaje, recesión, sangrado) se pintan en color sobre la encía del STL, por sitio de cada diente.
- Solo los hallazgos confirmados por el especialista se escriben en el odontograma y en la historia clínica. Las sugerencias de IA quedan en una capa aparte.
- Cada cambio queda con autor y fecha.

## Etapa 7: validación y regulación

- Segmentación: Dice y distancia de superficie contra segmentaciones de un especialista.
- Registro: error en milímetros por diente.
- Hallazgos: sensibilidad, especificidad y concordancia con el especialista, más calibración del score con casos de las clínicas.
- Registro de auditoría de cada sugerencia de IA y de la decisión que tomó el especialista.
- Regulación: la autorización de la FDA de los proveedores citados no equivale a autorización en otros países. Revisar con asesoría regulatoria el marco de dispositivos médicos en cada país donde se venda, antes de ofrecer hallazgos automáticos como función.

## Arquitectura del producto: plataforma única para ortodoncia

La plataforma gira alrededor del paciente y del diente: cada módulo nuevo es una vista o un tipo de orden sobre el mismo modelo de la boca, no un sistema aparte.

| Pieza | Qué contiene | Se apoya en |
| --- | --- | --- |
| Modelo de la boca | Paciente, dientes con FDI, estado, hallazgos, mediciones periodontales, corona 3D y raíz | Etapas 1 a 4 y 6 de este plan |
| Plan de tratamiento | Pasos por diente con tipo, estado, duración estimada y dependencias | Modelo de la boca |
| Órdenes y flujos | Imagenología, laboratorio y alineadores como órdenes con estados y tiempos máximos | Gestión de órdenes |
| Notificaciones | WhatsApp y correo por cambio de estado, cita próxima, cambio de alineador y control pendiente | Órdenes y plan de tratamiento |
| Vista del paciente | El mismo visor en modo presentación: situación inicial, pasos y resultado final | Visor y plan de tratamiento |

Reglas de diseño:

- Todo cuelga del paciente y del diente (número FDI).
- Cada cambio queda con autor y fecha.
- La IA sugiere y el especialista confirma; los planes propuestos por IA son siempre borrador.
- Los estados son explícitos y cada transición de estado puede disparar una notificación.

### Fase A: visor y modelo de la boca

Es el conjunto de etapas 1 a 4 y 6 de este plan: fusión STL + DICOM con raíces, odontograma y periodontograma como vistas. Entregable: un paciente abierto en el visor con corona, raíz, hueso y estado dental en un solo lugar.

### Fase B: plan de tratamiento como línea de tiempo

Cada paso del plan es una acción sobre un diente: extracción, perno, relleno, corona, brackets, alineadores o control periodontal.

- Campos de cada paso: acción, diente FDI, estado (propuesto, aceptado, agendado, en curso, hecho, cancelado), duración estimada, responsable y dependencias.
- Las dependencias fijan el orden: la extracción va antes del perno, y el perno antes de la corona. Los pasos sin dependencia entre sí se pueden hacer en paralelo.
- El sistema calcula las fechas estimadas de cada paso a partir de las dependencias y de las duraciones, y las recalcula cuando un paso se retrasa.
- Plantillas por tipo de tratamiento para no armar cada plan desde cero.
- Entregable: un plan real, como el ejemplo de extracción, perno, relleno, corona, segunda extracción y brackets, visible como línea de tiempo y ligado a los dientes del visor.

### Fase C: ortodoncia con alineadores y brackets

La ortodoncia es el primer tipo de tratamiento completo, y la especialidad en la que se concentra el producto.

- Alineadores: serie de etapas de movimiento entre la situación inicial y la final, intervalo de cambio en días, controles periódicos y fecha estimada de fin.
- Brackets: citas de control cada cierto número de semanas, cambios de arco y fecha estimada de retiro.
- Seguimiento periodontal: próxima sesión sugerida según el último periodontograma.
- Evolución: cada control guarda fecha, notas y fotos o escaneos, y se compara con lo planificado.
- Entregable: un tratamiento de alineadores completo, de punta a punta, con su calendario.

### Fase D: órdenes y notificaciones

- Imagenología, laboratorio y alineadores son órdenes con estados, tiempos máximos y responsable. Un estudio de imagenología, como los de Clínica Imagen, es una orden que al terminar adjunta su DICOM al paciente y dispara la carga de hallazgos.
- Las notificaciones salen de los cambios de estado: orden lista, cita próxima, cambio de alineador, control pendiente.
- Canales: WhatsApp y correo, con plantillas por tipo de aviso y confirmación de cita por parte del paciente.
- Registrar el consentimiento del paciente para recibir avisos y guardar el historial de cada envío.
- Entregable: un flujo completo de orden con avisos automáticos, probado en una clínica.

### Fase E: vista del paciente

Es el mismo visor en modo presentación, sin herramientas clínicas ni mediciones, para que el paciente vea de antemano cómo será su tratamiento.

- Situación inicial, pasos del tratamiento y resultado final, con animación entre las etapas del alineador.
- Línea de tiempo del plan con fechas estimadas.
- Enlace para compartir con el paciente, con vencimiento.
- Aviso visible de que es una simulación y no una garantía del resultado.
- Entregable: una presentación de caso lista para mostrar en consulta.

### Infraestructura

- El servidor actual (VPS sin GPU) sigue con el backend, el STL y la segmentación de malla.
- La segmentación del CBCT corre en GPU bajo demanda (por ejemplo RunPod, Modal o Replicate), con cola de trabajos y aviso al terminar. Para un PoC alcanza con CPU, pero tarda mucho y puede quedarse sin memoria.
- Elegir un proveedor que permita fijar la región y cumpla lo que exijan los clientes, porque los DICOM son datos de pacientes.

## Estrategia de producto: módulo premium dentro de InvokeIA

El visor, la planificación de ortodoncia y la parte financiera del plan se construyen como un módulo premium de InvokeIA, para laboratorios y clínicas grandes. El proyecto actual con Easy Align se mantiene como está.

- El módulo se activa por plan. El visor 3D, la fusión con DICOM y la planificación de alineadores viven en su propio servicio, con su propia GPU, y InvokeIA solo lo llama. Un doctor independiente no carga con nada de eso.
- El código nuevo se escribe en el repositorio de InvokeIA. Llevar piezas del visor desde el proyecto de Easy Align es copiar código de ese proyecto, y requiere la confirmación del abogado antes de hacerlo.
- Propiedad intelectual: el acuerdo con Easy Align fue de propiedad compartida, y la idea es darles una licencia perpetua gratuita de la extensión. Revisar con un abogado qué es el proyecto original y qué se construye después, antes de mezclar código.
- Ortodoncia es el primer servicio completo que se implementa.

### Escalones de plan

| Plan | Para quién | Incluye | Precio |
| --- | --- | --- | --- |
| Básico | Doctor independiente | Funciones actuales de InvokeIA | Por definir |
| Clínica | Clínica pequeña o mediana | Funciones actuales de InvokeIA para varios usuarios | Por definir |
| Premium | Laboratorio o clínica grande | Visor 3D, fusión DICOM, planificación de ortodoncia, presupuesto desde el plan, GPU y multisucursal | Por definir |

### Qué se reutiliza de InvokeIA

Pacientes, catálogo de servicios, facturación y pagos, y la parte de laboratorio que ya está en desarrollo. Falta revisar en el código qué se usa tal cual y qué hay que adaptar.

### Fase F: presupuesto y facturación desde el plan

Cada paso del plan de tratamiento se enlaza a un servicio del catálogo, con su precio. De ahí sale el presupuesto y del presupuesto sale la factura.

- El presupuesto se genera automáticamente a partir de los pasos del plan, y cambia cuando cambia el plan.
- Un PDF del presupuesto lleva las imágenes de cada etapa del tratamiento, para que el paciente vea lo que se le va a hacer, en qué orden y cuándo.
- Estados del presupuesto: borrador, enviado, aceptado, facturado, pagado parcial y pagado.
- Pagos con monto, fecha y método, y saldo pendiente. La vista del paciente muestra juntos el estado clínico del tratamiento y el estado de cuenta.
- La facturación fiscal de cada país queda para una segunda fase.
- Entregable: un plan de ortodoncia con presupuesto enviado, aceptado y con un pago parcial registrado.
- Esta fase va después de la fase B, porque depende del plan de tratamiento.

### Requisitos para clientes grandes

- Varias sucursales o clínicas dentro de una misma cuenta.
- Roles y permisos finos.
- Trazabilidad de cambios: quién cambió qué y cuándo.
- Datos de cada cliente aislados de los de otros, con región de almacenamiento definida.

## Integración técnica en InvokeIA

El visor entra a InvokeIA como paquete de componentes React, el backend nuevo del módulo va en Python con FastAPI, y la segmentación corre como servicio aparte, sin GPU al inicio.

- Visor como paquete: del proyecto de Easy Align se extraen solo el visor 3D y las herramientas de alineadores, como componentes React que InvokeIA importa como una pantalla más. La interfaz completa de Easy Align no se migra. Resultado: un solo inicio de sesión, un solo paciente y una sola base de datos. Antes de extraer nada, el abogado debe confirmar que se puede partir de ese código.
- Backend en Python con FastAPI: el módulo premium nace en Python con una API documentada, sin esperar a terminar la migración desde n8n. Python tiene las librerías de imagen médica: pydicom para DICOM, trimesh u Open3D para mallas y nnU-Net para segmentación.
- n8n sigue para las automatizaciones, como notificaciones y recordatorios. El modelo de datos del paciente y la parte pesada viven en Python.
- Servicio de segmentación y mallas: un servicio aparte, al que el backend llama por API con una cola de trabajos. Corre en un proceso separado con límite de memoria, para que un estudio pesado no tumbe el backend.

### Modo sin GPU (inicio)

Al principio la segmentación corre en CPU, porque todavía no hay GPU contratada. Solo la etapa 2 (segmentación del CBCT) la necesita: el visor, la alineación manual y el registro por ICP funcionan sin GPU.

- En CPU cada estudio puede tardar muchos minutos, y en un servidor pequeño puede quedarse sin memoria.
- El estudio se muestra de inmediato; la segmentación se procesa en segundo plano y la app avisa al terminar.
- Antes de segmentar, recortar la zona de interés (maxilar y mandíbula) y reducir la resolución si hace falta.
- Un solo trabajo a la vez y un límite de tamaño por estudio.
- Medir tiempo y memoria con 5 a 10 estudios reales antes de prometer plazos a clientes.
- La API del servicio es la misma con o sin GPU, así que pasar a GPU bajo demanda es un cambio de configuración y no de código. Contratarla cuando haya estudios reales de clientes o los tiempos no sean aceptables.

### Pasos concretos

1. Revisión legal: confirmar con un abogado que se puede partir del código de Easy Align.
2. Definir en el backend Python el esquema de paciente, estudio DICOM, STL, transformación 4x4 y plan de tratamiento, reutilizando lo que ya existe en InvokeIA.
3. Esqueleto FastAPI del módulo, con el inicio de sesión de InvokeIA.
4. Paquete React del visor: carga de STL y DICOM y alineación manual (etapa 1).
5. Servicio de segmentación en modo CPU con cola de trabajos, probado con estudios reales (etapa 2).
6. Registro automático por diente y modelo con raíces (etapas 3 y 4).
7. Plan de tratamiento y presupuesto, sobre el catálogo de servicios existente (fases B y F).
8. GPU bajo demanda cuando haga falta.

## Migración del código y modelo de datos centrado en el diente

La migración se hace en dos tiempos: primero una auditoría del código de Easy Align con Claude Code, y después un modelo de datos nuevo con el diente como eje. La migración de los datos de Easy Align al modelo nuevo se deja para el final.

### Auditoría del código de Easy Align

Claude Code lee el repositorio clonado en local y deja un inventario por escrito. Antes de copiar cualquier código, se completa la revisión legal (paso 1 de los pasos concretos).

- Frontend: visor 3D y herramientas de alineadores, con sus dependencias.
- Backend: el Docker Compose, las librerías Python de presegmentación y contorno, y los endpoints que usa el frontend.
- Base de datos de Easy Align: tablas y relaciones, que no se adaptan sino que se reemplazan.
- Lo propio de Easy Align: marca, pedidos, textos y datos. Se queda fuera.
- Librerías de terceros y sus licencias, para confirmar que permiten uso comercial.
- Para cada pieza, una decisión: mover tal cual, adaptar o reescribir.
- Entregable: un documento de inventario en el repositorio, con la decisión de cada pieza.

### Modelo de datos con el diente como eje

Se rediseña con el diente como eje, en lugar de adaptar la base de Easy Align. Todo cuelga de un registro por diente de cada paciente, identificado con su número FDI. Este es un borrador: falta comparar con el esquema actual de InvokeIA, que ya tiene historia clínica, odontograma, periodontograma y estética, antes de fijar las tablas.

| Tabla | Contenido |
| --- | --- |
| Diente del paciente | Un registro por diente, con número FDI y estado actual |
| Hallazgo | Tipo, superficie, origen (voz, IA o manual), confianza, estado (propuesto, confirmado o rechazado), autor y fecha |
| Medición periodontal | Profundidad de sondaje, recesión y sangrado por sitio, con fecha |
| Paso de tratamiento | Acción, estado, fechas, dependencias y servicio del catálogo |
| Etapa de alineador | Número de etapa, posición del diente y fecha de cambio |
| Estudio | DICOM, STL y transformación 4x4 |
| Servicio del catálogo | Servicio con precio, ya existente en InvokeIA |

- El odontograma, el periodontograma, el visor 3D y los alineadores son vistas o capas del mismo modelo, no módulos con datos propios.
- Nombre propuesto para el conjunto: ficha clínica unificada. Falta confirmarlo.
- Entregable: el modelo funcionando con el visor, con pacientes de prueba, antes de traer datos de Easy Align.

### Operación por voz

La voz es la forma principal de operar el visor. Hay un único receptor de comandos para todos los módulos: odontograma, periodontograma, tratamientos y, más adelante, estética.

1. Transcripción de la voz a texto.
2. Un modelo de lenguaje convierte la frase en un comando estructurado: acción, diente FDI, tipo, superficie y estado. Ejemplos: “caries en el 35”, “rotación en el 16”, “extracción del 48”.
3. El visor muestra el comando como propuesta, dibujada en la capa que corresponde, y escribe en pantalla lo que entendió.
4. El especialista confirma diciendo “confirma” o con un gesto, y solo entonces se guarda.
5. Cada registro guarda la frase original y su transcripción, para poder auditarlo.

Reglas:

- Nada se guarda sin confirmación, porque un número de diente mal entendido es un error clínico.
- Se valida el número de diente contra el estado del paciente, por ejemplo un diente ausente.
- Periodontograma: orden fijo de captura de los seis sitios por diente, y lectura de vuelta de lo entendido.
- Comando de deshacer en cada paso.
- Decisión abierta: proveedor de transcripción, probado con español y ruido de consultorio.
- La estética facial en 3D queda para más adelante, porque la cara es otra geometría y otro proyecto.

## Vistas 2D y 3D, biblioteca de piezas y simulación del plan

El visor alterna entre 2D y 3D sobre el mismo modelo de datos, y el plan de tratamiento se puede reproducir como una secuencia de animaciones para explicarle al paciente qué se le va a hacer. Esta es la parte más visible del producto ante el paciente.

### Interruptor 2D y 3D

- Es un solo modelo de datos con dos formas de dibujarlo. Nada de lo registrado se pierde al cambiar de vista.
- En 2D, el odontograma y el periodontograma se ven como hoy, con sus líneas.
- En 3D, lo mismo se pinta sobre el STL o sobre el volumen del DICOM, para que sea lo más realista posible.
- Por voz: “ver en 2D” y “ver en 3D” cambian la vista.
- En cualquiera de las dos vistas, el fondo es la imagen real del paciente: el STL o el DICOM.

### Biblioteca de piezas 3D

- Cada tratamiento del catálogo tiene su modelo 3D: perno, implante, corona, carilla, bracket y relleno.
- Los tipos distintos de una pieza, como los pernos, son variantes de la misma pieza con su forma y su tamaño.
- Origen de los modelos: comprarlos ya hechos, encargarlos a un diseñador 3D o generarlos. Decisión abierta.
- Empezar con diez o doce piezas de los tratamientos más comunes, con ortodoncia primero.
- Cada pieza se posiciona sobre el diente según su número FDI y su ubicación en el modelo.

### Animación de cada servicio

- Cada servicio del catálogo lleva una animación corta asociada, de tres a cinco segundos: el perno que entra, el diente que sale, el relleno que se llena.
- El plan de tratamiento es una línea de tiempo que reproduce esas animaciones una tras otra, con el paso, la fecha y el precio al lado.
- La misma secuencia sirve para el paciente, en la vista de presentación, y para el doctor como referencia de lo que se va a hacer.
- La primera versión incluye solo las animaciones de ortodoncia, que ya existen en el planificador. El resto de los servicios se agrega después.

### Aviso al paciente

La animación explica, pero no promete. El resultado de un caso depende del paciente, y en ortodoncia la simulación es una predicción. Toda vista de simulación y todo presupuesto con imágenes llevan una nota visible: es ilustrativo y lo confirma el especialista.

## Fuentes de modelos 3D y licencias

Buscar los modelos 3D y revisar sus licencias es un paso del plan. Los sitios de abajo son candidatos para revisar, no una lista verificada: no se confirmaron precios ni licencias de modelos concretos, y ambos se ven en la página de cada modelo.

| Necesidad | Dónde buscar | Nota |
| --- | --- | --- |
| Implantes, pilares y coronas sueltos | TurboSquid y CGTrader | Mezclan modelos gratis y de pago, con paquetes como uno de seis piezas de implante |
| Brackets y ortodoncia | GrabCAD y 3DMDB | GrabCAD tiene modelos CAD gratuitos |
| Anatomía dental | Sketchfab y la colección de dientes permanentes de la Universidad de Dundee | Muchos modelos gratis de Sketchfab son Creative Commons no comerciales |
| Implantes con medidas reales de fabricante | Bibliotecas descargables de Planmeca y Vulcan Dental | Suelen tener condiciones propias de uso |

Otros sitios con modelos gratuitos: Printables y Cults.

Reglas para elegir:

- Usar solo modelos CC0, con licencia comercial explícita o comprados con licencia. Una licencia Creative Commons no comercial no sirve para un producto que se vende.
- Llevar un registro de cada pieza: origen, licencia, fecha de descarga y enlace.
- Comprar un set coherente para que todas las piezas tengan el mismo estilo.
- Los modelos generales no tienen las medidas de una marca. Para medidas reales, usar las bibliotecas de fabricantes y leer sus condiciones.

### Recomendación de origen (por confirmar)

1. Ahora: generar formas simples por código, como un perno cónico con rosca o una corona básica, con variantes ajustables por tamaño. Sirven para probar el flujo de animaciones. Claude Design y Canva generan imágenes y diseños 2D, no mallas 3D para el visor.
2. Antes de llegar a clientes: comprar un set con licencia comercial, o encargar las diez o doce piezas a un diseñador 3D con licencia propia. Las piezas son parte de lo que se vende, y conviene que sean propias.

### Piezas de ortodoncia para la primera versión

Primera versión armada de memoria, para revisar. Los sitios son candidatos y no se verificó que tengan cada pieza. “Por código” significa que la pieza se genera con geometría paramétrica y no se descarga.

| Pieza | Variantes | Origen sugerido |
| --- | --- | --- |
| Bracket metálico | Incisivo, canino, premolar y molar | GrabCAD o 3DMDB para descargar; por código para el prototipo |
| Tubo molar | Cementado o con banda | GrabCAD o 3DMDB; por código para el prototipo |
| Arco ortodóncico | Redondo y rectangular, según el material | Por código, siguiendo la curva de la arcada |
| Ligadura elástica o módulo | Por color | Por código |
| Attachment de alineador | Rectangular y elipsoidal, por tamaño | Por código |
| Alineador transparente | Una lámina por etapa | Por código, como un desplazamiento de la superficie de las coronas del STL |
| Elástico intermaxilar | Por clase de elongación | Por código |
| Mini-implante ortodóncico | Por longitud y diámetro | TurboSquid, CGTrader o bibliotecas de fabricantes |
| Retenedor | Fijo (alambre lingual) y removible (lámina o Hawley) | Por código; el removible comparte el método del alineador |
| Expansor palatino | Por tipo | CGTrader o GrabCAD |

Las piezas del odontograma y el periodontograma que InvokeIA ya tiene se cruzan con esta lista cuando se revise el esquema actual.

## Orden recomendado y decisiones abiertas

1. Etapa 1: visor unificado con alineación manual.
2. Etapas 2 y 3 en paralelo: segmentación del CBCT y registro automático.
3. Etapa 4: modelo con raíces y nuevas mediciones en el planificador.
4. Etapa 6: odontograma y periodontograma como vistas del visor. No depende de la IA.
5. Etapa 5: capas de hallazgos.
6. Etapa 7: validación continua, desde que exista la primera segmentación.

Decisiones abiertas:

- Licencia de ToothFairy y de sus pesos para uso comercial.
- Hallazgos en 2D: proveedor comercial por API o modelo propio.
- GPU propia o servicio en la nube para la segmentación.
- Umbral de error de registro aceptable para el especialista.
- Almacenamiento y consentimiento para los DICOM de los pacientes.

## Orientaciones para Claude Code

Claude Code planifica primero, ejecuta por etapas y verifica al final de cada una con un caso de ejemplo real. Nada pasa a la etapa siguiente sin aprobación.

### Preparación

- Abrir Claude Code en una carpeta de trabajo con tres cosas: el repositorio de Easy Align clonado, el repositorio de InvokeIA y la carpeta del caso de ejemplo.
- Exportar este documento a Markdown y guardarlo como docs/PLAN.md en el repositorio. Claude Code lo lee como contexto.
- Crear un archivo CLAUDE.md con las reglas de trabajo de la última sección de abajo.
- Pedirle siempre que planifique antes de escribir código.

### Caso de ejemplo

Un solo caso sirve para probar las etapas 1 a 4: un CBCT en DICOM y dos STL, uno de la arcada superior y otro de la inferior.

- Carpeta sugerida: data/caso-ejemplo, con la serie DICOM completa y los dos STL. Los datos del caso no se suben a git.
- Anonimizar el DICOM antes de usarlo. No usar datos de pacientes reales sin autorización.
- Condiciones para que el caso sirva: el CBCT muestra las raíces completas de la mayoría de los dientes, y los STL son del mismo paciente, con fecha cercana al CBCT y sin extracciones ni tratamientos entre los dos estudios.
- No hace falta que el DICOM y los STL vengan alineados. Alinearlos es justamente lo que hacen las etapas 1 y 3.
- Cada arcada se registra por separado contra su maxilar o mandíbula en el CBCT. La relación entre las dos arcadas solo es correcta si la mordida del CBCT coincide con la de los STL.
- Los artefactos metálicos (coronas, brackets, implantes) degradan las coronas en el CBCT. Es normal que esos dientes alineen peor.
- Primer informe que debe entregar Claude Code, con pydicom y trimesh: orientación, espaciado y tamaño de voxel del DICOM, unidades y dimensiones de cada STL, y si las raíces se ven completas.
- Atajo para ver raíces rápido: las raíces ya están en el DICOM. En la etapa 1, el volumen del CBCT con las coronas del STL encima ya las muestra, sin segmentar nada.

### Cómo pedirle cada etapa

| Etapa | Qué pedirle | Prueba con el caso de ejemplo |
| --- | --- | --- |
| 0 | Auditar el repositorio de Easy Align y dejar un inventario, sin copiar código hasta la confirmación legal | Inventario revisado por Mark |
| 1 | Visor con el DICOM y los dos STL en la misma escena, cortes y 3D, alineación manual por puntos y matriz 4x4 guardada | Las coronas de los STL quedan sobre las coronas del CBCT y se ven las raíces debajo |
| 2 | Servicio de segmentación en CPU con cola de trabajos, que devuelva una malla por diente con número FDI | Mallas con raíz para la mayoría de los dientes, con tiempo y memoria medidos |
| 3 | Registro automático por diente con ICP, y error residual por diente | Tabla de error en milímetros por diente, y capturas de antes y después |
| 4 | Unir cada raíz a su corona, y calcular colisión entre raíces y distancia a la cortical | Medidas del caso, con un indicador de confianza |

Las etapas 5 en adelante (hallazgos, voz, plan de tratamiento, presupuesto y vista del paciente) se planifican cuando termine la etapa 4.

Riesgo a aclarar en la etapa 2: confirmar que existen pesos preentrenados con licencia utilizable. Si no, entrenar requiere GPU por unas horas.

### Prompt inicial sugerido

```
Eres el ingeniero principal del modulo premium de InvokeIA: un visor dental 3D unificado donde el diente (numero FDI) es el eje de todo. Lee docs/PLAN.md completo.

Tu primera tarea es PLANIFICAR, no programar:
1. Lee el repositorio de InvokeIA y el de Easy Align (solo lectura). Resume el stack de InvokeIA: frontend React, backend en migracion de n8n a Python con FastAPI.
2. Inspecciona el caso de ejemplo en data/caso-ejemplo (DICOM y dos STL, superior e inferior) con pydicom y trimesh. Reporta orientacion, espaciado, tamano de voxel, unidades y dimensiones de los STL, y si las raices se ven completas en el CBCT.
3. Entrega un plan para las etapas 0 a 4 del documento: tareas, archivos a crear, dependencias, riesgos, como se prueba cada etapa con el caso de ejemplo y una estimacion relativa de esfuerzo.
4. Detente y espera mi aprobacion antes de escribir codigo.

Reglas: no modificar el repositorio de Easy Align. No copiar codigo de Easy Align hasta que Mark confirme que la revision legal esta hecha. No subir datos de pacientes ni DICOM a git ni a servicios externos. Una rama por etapa, commits pequenos. Al terminar cada etapa, entrega un informe con lo hecho, lo que fallo y lo que queda. Las medidas de raiz son estimaciones. Si falta informacion, pregunta.
```

### Reglas permanentes para CLAUDE.md

- El número FDI del diente es la clave de todo el modelo de datos.
- La IA propone y el especialista confirma. Nada se guarda como confirmado sin esa confirmación.
- El repositorio de Easy Align es de solo lectura. No se copia código hasta la confirmación legal.
- Datos de pacientes y DICOM no van a git ni a servicios externos.
- Cada modelo 3D de terceros se registra con su origen, licencia, fecha y enlace.
- Una rama por etapa, y un informe al terminar cada una.
- Las medidas de raíz se muestran como estimaciones.

## Fuentes

- [DENTEX](https://dentex.grand-challenge.org/data/)
- [ToothFairy3](https://ditto.ing.unimore.it/toothfairy3)
- [Segmentación multiestructura en CBCT: ToothFairy2 (CVPR 2025)](https://openaccess.thecvf.com/content/CVPR2025/papers/Bolelli_Segmenting_Maxillofacial_Structures_in_CBCT_Volumes_CVPR_2025_paper.pdf)
- [Overjet CBCT Assist](https://www.drbicuspid.com/dental-business/regulatory-updates/article/15774427/overjet-gets-fda-nod-for-cbct-assist)
- [Pearl, panorámicas](https://www.dentistrytoday.com/?p=131671)
- [Diagnocat, carta de la FDA](https://www.accessdata.fda.gov/cdrh_docs/pdf25/K252934.pdf)
