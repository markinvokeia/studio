# Guion de la demo — Órdenes de estudio y laboratorio

**Es una demo, no una promo:** muestra con detalle lo construido, para que Clínica Imagen lo pase a su equipo. **Duración estimada: 11–12 min**, en 8 capítulos con título en pantalla.

Cómo se arma:
- Se graba en el DEV de Clínica Imagen con Playwright (`scripts/videos/demo-ordenes/`).
- La voz es la del usuario (ElevenLabs).
- La apertura y el cierre son placas con el logo de Invoke IA.

Cada escena indica qué se ve (**Pantalla**) y qué se dice (**Voz**). Entre comillas latinas, lo que se dicta en voz alta.

---

## 0. Apertura (placa) · ~0:15

**Pantalla:** logo de Invoke IA, «Órdenes de estudio y laboratorio», y los capítulos de la demo.

**Voz:**
> Esta demo recorre todo lo construido para las órdenes de estudio: cómo entra una orden en papel, cómo se revisa y se completa, cómo avanza en la clínica hasta entregarse, y el adelanto del laboratorio.

---

## 1. La bandeja de órdenes · ~1:00

**Pantalla:**
1. Órdenes de Estudio abre en **En curso**.
2. Recorrer el filtro de estado (En curso, Por agendar, todos), el canal, **Filtros** y **Ordenar por**.
3. Buscador: buscar por apellido, después por cédula y por número de orden.
4. En una fila, la fecha de la cita y **Ver en la agenda**; las acciones de la fila según el estado (Agendar, Confirmar, Entregar, Anular).
5. Cambiar a **Tablero**: una columna por estado, con desplazamiento que va cargando más, y el orden de las tarjetas.

**Voz:**
> La bandeja abre en las órdenes en curso: lo que la recepción tiene que mover. Se filtra por estado (por ejemplo, las que faltan agendar), por canal y por fecha, y se ordena por prioridad o por fecha.
> Un solo buscador encuentra cualquier orden por número, paciente, cédula, teléfono, doctor o fecha.
> Cada fila muestra la cita, con un enlace directo a la agenda, y solo las acciones que corresponden a su estado.
> En el tablero, cada columna es un estado, de borrador a entregada; cada columna carga más órdenes a medida que se baja.

---

## 2. Nueva orden desde la foto · ~1:00

**Pantalla:**
1. **Nueva orden**: el modal pide frente y dorso.
2. Mostrar que se puede arrastrar, pegar o sacar la foto con la cámara, e intercambiar frente y dorso.
3. **Continuar con las fotos**.
4. Mientras dice «Extrayendo», escribir algo a mano (por ejemplo, la aclaración).
5. *(Corte de la espera.)* «Leído de la foto»: la cantidad de datos dudosos y los ilegibles.
6. Mostrar también **Crear manualmente** (sin fotos), sin entrar.

**Voz:**
> Una orden nueva empieza por la foto del frente y del dorso: se arrastran, se pegan o se sacan con la cámara. También se puede cargar a mano.
> La lectura corre en segundo plano. Mientras tanto se puede seguir completando, y lo que escribe la persona nunca se pisa.
> Al terminar, la orden queda precargada, y arriba se ve cuántos datos quedaron en duda o no se pudieron leer.

---

## 3. Revisar contra el papel, a pantalla completa · ~1:45

**Pantalla:**
1. **Maximizar** el visor.
2. Recorrer los puntos con **Siguiente**: cada uno acerca su lugar en el papel y muestra qué se leyó («En el papel: …»).
3. **Paciente:** hay dos Emily Salinas; se elige la correcta por la cédula.
4. **Doctor:** «Reyane Orlando» no existe con ese nombre; se busca y se vincula a GULARTE REYANE.
5. **Teléfono dudoso:** se compara con el papel y **Está bien**.
6. **Medio de envío:** en el papel no hay nada marcado; queda pendiente y se quita Medcloud por voz en el capítulo 5.
7. Botones del punto: Está bien, Descartar, Nota, anterior y siguiente.
8. Zoom con la rueda o con los botones, y pasar al dorso.
9. Al final: «Todo revisado».

**Voz:**
> La revisión se hace contra el papel, a pantalla completa. Cada punto en duda se abre en su lugar de la foto, con lo que se leyó, y se resuelve ahí mismo.
> Si hay dos pacientes con el mismo nombre, se elige el correcto por la cédula. Si el doctor no figura tal como está escrito, se busca y se vincula; y si no existe, se registra desde acá con los datos de la foto.
> Lo que se leyó bien se confirma; también se puede descartar, o dejarle una nota.
> Cuando no queda nada pendiente, la orden dice «Todo revisado».

---

## 4. Completar a mano y el buscador de estudios · ~1:15

**Pantalla:**
1. El menú de secciones de la izquierda, con los estudios marcados y los pendientes.
2. **Tomografía**: elegir la opción **1 a 3 piezas** y marcar la pieza 23 en el odontograma.
3. Buscador del encabezado, **Buscar un estudio**: escribir «modelos» y agregar **Impresión de modelos de trabajo** (es un trabajo de laboratorio).
4. **Datos de la orden**: sede, canal, medio de envío y aclaración (qué es obligatorio para confirmar).
5. **Resumen**: los estudios con sus piezas, y «Falta para confirmar», cuyos atajos llevan a cada campo.

**Voz:**
> Lo que la foto no trajo se completa a mano. Cada sección del formulario sigue el papel de la clínica, con sus opciones y las piezas en el odontograma.
> Para no recorrer todo, el buscador del encabezado encuentra cualquier estudio en un segundo y lleva directo a él. Acá agregamos la impresión de modelos de trabajo, que es un trabajo de laboratorio.
> El resumen muestra todo junto, y si falta algo para confirmar, cada aviso lleva al campo.

---

## 5. Dictar la orden · ~1:15

**Pantalla:** **Dictar**. Cada frase muestra arriba lo que entendió.
1. «Doctor Reyane Gularte»: pregunta cuál de los dos; «el segundo».
2. «Sede Carrasco y canal presencial».
3. «Panorámica, indicación ortodoncia».
4. «Aclaración: la paciente tiene ortodoncia fija».
5. «Deshacer» (se ve que vuelve atrás) y repetir.
6. «Siguiente problema» y «está bien».
7. «Guardar borrador».

**Voz** (frase de entrada, como cierre del capítulo anterior):
> Pero para hacerlo incluso más rápido: a medida que quien revisa la orden va mirando el papel, puede ir dictando lo que ve, y la orden se va llenando sola.

**Voz:**
> Con «Dictar», cada frase carga su dato: el doctor, la sede, el canal, un estudio con su indicación o una aclaración. Si algo es ambiguo, pregunta; y si se equivocó, se deshace.
> La revisión también se hace hablando. El siguiente problema es el medio de envío: en el papel no hay ninguno marcado, así que se quita («Quitar Medcloud»). Guardar siempre lo decide la persona.

---

## 6. Confirmar: la orden revisada y la derivación al laboratorio · ~1:00

**Pantalla:**
1. El borrador guardado.
2. **Confirmar** y su diálogo (qué se exige: paciente, doctor, sede, canal, frente y dorso, al menos un estudio).
3. Estado **Revisada**.
4. El aviso **Derivada al laboratorio**, con el número de la solicitud.
5. Abrir la solicitud: estado **Pipeline**, con el trabajo «Modelos de trabajo» ya cargado y la referencia a la orden.
6. Volver a la orden.

**Voz:**
> Toda orden se guarda primero como borrador, y la revisión es un paso aparte. Al confirmarla, el sistema exige los datos obligatorios y la orden queda revisada.
> Aunque no es parte de este sprint, ya empezamos con la derivación al laboratorio. Si la orden lleva algún servicio de laboratorio, en el mismo momento en que se confirma se crea la solicitud, con los trabajos ya cargados. La solicitud cae en Pipeline, que es el primer estado de la documentación. Si la orden no lleva trabajos de laboratorio, no se crea nada.

---

## 7. La orden en la clínica: de la agenda a la entrega · ~2:00

**Pantalla:**
1. **Agendar** desde la orden: la agenda abre con el paciente, el doctor, la sede y los estudios cargados. Elegir hoy en un horario libre y **Guardar**.
2. **Ver en la agenda** y **Volver a órdenes**. Estado **Agenda pendiente**.
3. En la agenda, pasar la cita a **Confirmada**: la orden queda **Agendada**.
4. En el detalle de la orden, el paso siguiente, por voz:
   - «Llegó la paciente» → **Paciente presente**.
   - «Empezar» → **En ejecución**.
   - «Terminar» → **Estudio completado**.
5. **Entregar** con su diálogo → **Entregada**.
6. El indicador de estados arriba del detalle.
7. La pestaña **Actividad**: cada cambio con quién y cuándo.
8. La ficha de la paciente, pestaña **Órdenes**.
9. **Anular** una orden vieja: pregunta si cancelar también su cita, y su solicitud en Pipeline se cancela sola.

**Voz:**
> Desde la orden se agenda en la sede que corresponde, con todo cargado. Cada orden tiene una sola cita, y la cita mueve la orden: reservada queda en agenda pendiente; cuando el paciente confirma, agendada.
> El día del estudio, el paso siguiente está siempre a mano, y también se dice en voz alta: llegó la paciente, empezar, terminar. Al completarse el estudio, la orden queda lista para entregar.
> El historial registra cada paso, con quién y cuándo, y la orden también aparece en la ficha del paciente.
> Si una orden se anula, se pide el motivo, y la solicitud que seguía en Pipeline se cancela sola.

---

## 8. Laboratorio (adelanto) · ~2:00

**Pantalla:**
1. Laboratorio, **Solicitudes**: la solicitud de la orden pasó sola a **Recibida** al completarse el estudio.
2. Detalle: el avance (Pipeline → Recibida → Validada → Asignada), los datos arriba y «Qué falta para validar».
3. Cada faltante abre el formulario en su campo. **Dictar** en la solicitud: «bimaxilar», «indicaciones: modelos de estudio para planificar la ortodoncia».
4. El archivo del escaneo, la fecha de entrega y «Se factura como» (el artículo con el que se factura).
5. **Pedir aclaración**: el diálogo con su motivo, sin confirmarlo.
6. **Validar**.
7. «Asignala a producción», por voz: el diálogo pide un responsable para cada orden de trabajo.
8. La pestaña **Órdenes de trabajo**, con el enlace a cada una.
9. Laboratorio, **Órdenes de trabajo**: lista y tablero por fecha de entrega.
10. El tablero de solicitudes por estado.

**Voz:**
> En el laboratorio, la solicitud pasa sola de Pipeline a Recibida cuando el estudio se completa. El detalle muestra el avance y qué falta para validarla, y cada faltante abre el formulario en ese campo. También se completa por voz: el maxilar, las indicaciones, las piezas.
> El artículo con el que se factura se elige solo. Si algo no está claro, se pide una aclaración al odontólogo con su motivo; si está completo, se valida.
> La solicitud se convierte en órdenes de trabajo recién cuando se valida y se asigna a producción: una orden por cada trabajo, con su responsable y su fecha de entrega. Estas reglas son una propuesta que el laboratorio todavía tiene que ratificar; las etapas de producción y el despacho son lo próximo.

---

## 9. Cierre (placa) · ~0:15

**Pantalla:** logo; el recorrido Foto → Revisión → Agenda → Entrega → Laboratorio → Producción; «Próximos pasos»; www.invokeia.com.

**Voz:**
> De la foto a la producción, sin volver a cargar los datos. Para seguir avanzando necesitamos la firma del acta, y que el laboratorio valide las reglas y las equivalencias de productos.

---

## Fuera de la demo

Están construidas pero apagadas en esta etapa, así que **no aparecen en pantalla**:
- las órdenes por WhatsApp;
- los mensajes y notas de la orden;
- el link para que el paciente se agende solo;
- «Mis órdenes» en el portal del paciente;
- la pestaña de órdenes en la ficha del doctor;
- las etapas del laboratorio y el despacho.
