/**
 * Guion de la demo: órdenes de estudio → clínica → solicitud de laboratorio → orden de trabajo.
 * Es una demo detallada (para que la clínica la pase a su equipo), en capítulos.
 *
 * Cada capítulo tiene varios audios (ElevenLabs, voz del usuario) en videos/demo-ordenes/audio/<id>.mp3:
 * tramos de narración y las frases que se "dicen" al dictado o a los comandos de voz (say-*).
 * record.mjs marca en qué momento de la grabación entra cada uno, y make-video.mjs los pone ahí: la
 * imagen va a velocidad real mientras suena un audio y los silencios largos se aceleran.
 * La apertura y el cierre son placas con el logo (cards.mjs), no parte de la grabación.
 * El texto queda acá para regenerar un audio si cambia.
 */

export const SCENES = [
  {
    id: '01-apertura',
    title: 'Órdenes de estudio y laboratorio',
    vo: 'Esta demo recorre todo lo construido para las órdenes de estudio: cómo entra una orden en papel, cómo se revisa y se completa, cómo avanza en la clínica hasta entregarse, y el adelanto del laboratorio.',
  },
  {
    id: '02-bandeja',
    title: '1 · La bandeja de órdenes',
    vo: [
      ['c1-a', 'La bandeja abre en las órdenes en curso: lo que la recepción tiene que mover.'],
      ['c1-b', 'Se filtra por estado, por ejemplo las que faltan agendar, por canal y por fecha, y se ordena por prioridad o por fecha.'],
      ['c1-c', 'Un solo buscador encuentra cualquier orden por número, paciente, cédula, teléfono, doctor o fecha.'],
      ['c1-d', 'Cada fila muestra su cita, con un enlace directo a la agenda, y solo las acciones que corresponden a su estado.'],
      ['c1-e', 'En el tablero, cada columna es un estado, de borrador a entregada, y va cargando más órdenes a medida que se baja.'],
    ],
  },
  {
    id: '03-foto',
    title: '2 · Nueva orden desde la foto',
    vo: [
      ['c2-a', 'Una orden nueva empieza por la foto del frente y del dorso: se arrastran, se pegan o se sacan con la cámara, y si quedaron al revés, se intercambian. También se puede crear a mano, sin fotos.'],
      ['c2-b', 'La lectura corre en segundo plano. Mientras tanto se puede seguir completando, y lo que escribe la persona nunca se pisa.'],
      ['c2-c', 'Al terminar, la orden queda precargada, y arriba se ve cuántos datos quedaron en duda.'],
    ],
  },
  {
    id: '04-revision',
    title: '3 · Revisar contra el papel',
    vo: [
      ['c3-a', 'La revisión se hace contra el papel, a pantalla completa. Con «Siguiente», cada punto en duda se abre en su lugar de la foto, con lo que se leyó.'],
      ['c3-b', 'Hay dos Emily Salinas, así que se elige la correcta por la cédula.'],
      ['c3-c', 'El doctor no figura tal como está escrito: se busca y se vincula. Si no existiera, se registra desde acá, con los datos de la foto.'],
      ['c3-d', 'Lo que se leyó bien se confirma; también se puede descartar, o dejarle una nota.'],
      ['c3-e', 'Así se repasa punto por punto, del frente al dorso: acá, la pieza veintitrés anotada en la tomografía. El visor también acerca y aleja.'],
    ],
  },
  {
    id: '05-manual',
    title: '4 · Completar a mano',
    vo: [
      ['c4-a', 'Lo que la foto no trajo se completa a mano. Cada sección sigue el papel de la clínica: la tomografía pide su opción, y las piezas se marcan en el odontograma.'],
      ['c4-b', 'Para no recorrer todo el formulario, el buscador del encabezado encuentra cualquier estudio en un segundo. Agregamos la impresión de modelos de trabajo, que es un trabajo de laboratorio.'],
      ['c4-c', 'El resumen muestra todo junto, y cada dato que falta para confirmar lleva directo a su campo.'],
      ['c4-d', 'Pero para hacerlo incluso más rápido: a medida que quien revisa la orden va mirando el papel, puede ir dictando lo que ve, y la orden se va llenando sola.'],
    ],
  },
  {
    id: '06-dictado',
    title: '5 · Dictar la orden',
    vo: [
      ['c5-a', 'Con «Dictar», cada frase carga su dato, y arriba se ve lo que entendió.'],
      ['say-sede', 'Sede Carrasco y canal presencial.'],
      ['say-pano', 'Panorámica, indicación ortodoncia.'],
      ['c5-b', 'Acá entendió otro estudio. Se deshace con una palabra, y se vuelve a decir.'],
      ['say-deshacer', 'Deshacer.'],
      ['say-pano2', 'Indicación de la panorámica: ortodoncia.'],
      ['say-siguiente', 'Siguiente problema.'],
      ['c5-c', 'La revisión también se hace hablando. El siguiente problema es el medio de envío: en el papel no hay ninguno marcado, así que se quita.'],
      ['say-quitar', 'Quitar Medcloud.'],
      ['c5-d', 'Guardar siempre lo decide la persona.'],
      ['say-guardar', 'Guardar borrador.'],
    ],
  },
  {
    id: '07-confirmar',
    title: '6 · Confirmar y derivar al laboratorio',
    vo: [
      ['c6-a', 'Toda orden se guarda primero como borrador. Al confirmarla, el sistema exige los datos obligatorios, y la orden queda revisada.'],
      ['c6-b', 'Aunque no es parte de este sprint, ya empezamos con la derivación al laboratorio. Si la orden lleva algún servicio de laboratorio, en el mismo momento en que se confirma se crea la solicitud, con los trabajos ya cargados.'],
      ['c6-c', 'La solicitud cae en Pipeline, que es el primer estado de la documentación. Si la orden no lleva trabajos de laboratorio, no se crea nada.'],
    ],
  },
  {
    id: '08-clinica',
    title: '7 · De la agenda a la entrega',
    vo: [
      ['c7-a', 'Desde la orden se agenda en la sede que corresponde, con el paciente, el doctor y los estudios ya cargados.'],
      ['c7-b', 'Cada orden tiene una sola cita, y la cita mueve la orden: reservada, queda en agenda pendiente; cuando el paciente confirma, pasa a agendada.'],
      ['c7-c', 'El día del estudio, el paso siguiente está siempre a mano, y también se puede decir en voz alta.'],
      ['say-llego', 'Llegó la paciente.'],
      ['say-empezar', 'Empezar el estudio.'],
      ['say-terminar', 'Terminar el estudio.'],
      ['c7-d', 'Con el estudio completado, la orden queda lista para entregar.'],
      ['c7-e', 'El historial registra cada paso, con quién y cuándo, y la orden también aparece en la ficha del paciente.'],
      ['c7-f', 'Si una orden se anula, se pide el motivo, y la solicitud que seguía en Pipeline se cancela sola.'],
    ],
  },
  {
    id: '09-laboratorio',
    title: '8 · Laboratorio (adelanto)',
    vo: [
      ['c8-a', 'En el laboratorio, la solicitud de esta orden pasó sola de Pipeline a Recibida cuando el estudio se completó.'],
      ['c8-b', 'El detalle muestra el avance y qué falta para validarla. Cada faltante abre el formulario en ese campo, y también se completa por voz.'],
      ['say-bimaxilar', 'Bimaxilar.'],
      ['say-indicaciones', 'Indicaciones: modelos de estudio para planificar la ortodoncia.'],
      ['say-entrega', 'Entrega para el 29 de diciembre.'],
      ['c8-c', 'El escaneo se adjunta como archivo, y se indica el artículo con el que se factura.'],
      ['c8-d', 'Si algo no está claro, se le pide una aclaración al odontólogo, con su motivo. Si está completa, se valida.'],
      ['say-validar', 'Validala.'],
      ['c8-e', 'La solicitud se convierte en órdenes de trabajo recién cuando se asigna a producción: una orden por cada trabajo, con su responsable y su fecha de entrega.'],
      ['say-asignar', 'Asignala a producción.'],
      ['c8-f', 'Estas reglas son una propuesta que el laboratorio todavía tiene que ratificar. Las órdenes de trabajo se ven en una lista y en un tablero por fecha de entrega; las etapas de producción y el despacho son lo próximo.'],
    ],
  },
  {
    id: '10-cierre',
    title: 'De la foto a la producción',
    vo: 'De la foto a la producción, sin volver a cargar los datos. Para seguir avanzando necesitamos la firma del acta, y que el laboratorio valide las reglas y las equivalencias de productos.',
  },
];

/** Voz y modelo con los que se generaron los audios (ElevenLabs). */
export const VOICE = { voice_id: 'MSfo3SdqcZOqBjt1pxj1', name: 'Raidel', model_id: 'eleven_v4' };
