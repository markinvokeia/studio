import type { LabRequestChannel, LabRequestOrigin } from '@/lib/types';

/**
 * Cómo se dice, y cómo lo escribe el navegador, lo que en el catálogo de Imagen Lab tiene otro
 * nombre. Los nombres del catálogo se reconocen solos, por cómo suenan: acá va únicamente lo que no
 * alcanza con eso. Para sumar una forma nueva, agregarla a la lista que corresponda.
 *
 * Las claves de productos son el nombre del catálogo en minúsculas, sin tildes ni paréntesis ni
 * palabras cortas ("DOE (dispositivo ortopédico estabilizador)" → "doe"). Las de opciones,
 * `código del atributo:etiqueta` con el mismo criterio ("material:disilicato litio"). Si el
 * catálogo no tiene ese producto u opción, no hacen nada.
 */
export const PRODUCT_SPOKEN: Record<string, string[]> = {
  doe: ['placa doe', 'placa miorrelajante', 'placa neuromiorrelajante', 'placa de relajacion', 'placa de bruxismo', 'placa oclusal', 'dou'],
  'placa blanqueamiento': ['cubeta de blanqueamiento', 'cubetas de blanqueamiento', 'placas de blanqueamiento'],
  'protector bucal': ['protector deportivo', 'protector'],
  'placa estampada individualizada': ['placa estampada'],
  'dispositivo correccion atm': ['correccion de atm', 'dispositivo de atm'],
  'planificacion alineadores': ['plan de alineadores', 'set up', 'setup'],
  alineadores: ['alineador', 'alineadores invisibles'],
  contencion: ['contenciones', 'placa de contencion', 'placas de contencion', 'retenedor', 'retenedores'],
  dam: ['dispositivo de avance', 'antironquido', 'anti ronquido', 'placa de avance'],
  'guia iniciadora piloto': ['guia piloto', 'guia de fresa iniciadora', 'guia iniciadora'],
  'guia implantes sin anillos': ['guia sin anillos'],
  'cirugia virtual diseno impresion guia': ['cirugia virtual'],
  endoguia: ['endoguide', 'endo guia'],
  perioguia: ['perioguide', 'perio guia'],
  'guia elevacion sinusal': ['elevacion de seno', 'guia de seno'],
  'guia descubierta': ['guia punch', 'punch'],
  'guia tallado mock up': ['guia de tallado'],
  'modelos zocalados': ['modelo zocalado', 'zocalados'],
  'modelos articulados': ['modelos articulados con bisagra', 'modelo articulado'],
  'impresion modelos': ['modelos impresos', 'imprimir modelos'],
  'cubetas bebe': ['cubeta para bebe', 'cubetas de bebe'],
  'corona provisoria': ['provisorio', 'provisoria', 'corona provisional', 'provisional'],
  incrustacion: ['incrustaciones', 'inlay', 'onlay'],
  endocrown: ['endo corona', 'endocorona'],
  'diseno sonrisa mock up': ['diseno de sonrisa', 'mock up', 'mockup'],
  'protesis completa': ['dentadura completa', 'protesis total'],
  'protesis parcial removible': ['protesis parcial', 'removible', 'ppr'],
  'agregado piezas protesis': ['agregado de pieza', 'agregar pieza a protesis'],
  'reparacion protesis': ['arreglo de protesis'],
  'profilaxis protesis': ['limpieza de protesis'],
  'plastia impresion craneo': ['plastia de craneo'],
  'reconstruccion mandibula': ['reconstruccion mandibular'],
  'guia corte perone': ['guia de perone'],
};

export const OPTION_SPOKEN: Record<string, string[]> = {
  'material:disilicato litio': ['disilicato', 'emax', 'e max'],
  'material:zirconio monolitico': ['zirconio', 'zirconia', 'circonio', 'circonia'],
  'material:estratificada sobre zirconio': ['estratificada', 'zirconio estratificado'],
  'material:feldespato': ['feldespatica', 'porcelana'],
  'material:resina vita': ['vita'],
  'material:pmma': ['pe eme eme a', 'p m m a'],
  'maxilar:superior': ['arriba', 'arcada superior', 'maxilar superior'],
  'maxilar:inferior': ['abajo', 'arcada inferior', 'mandibular'],
  'maxilar:bimaxilar': ['ambos maxilares', 'ambas arcadas', 'las 2 arcadas', 'arriba y abajo', 'superior e inferior', 'superior y inferior'],
  'soporte:sobre implante': ['implantosoportada', 'implantosoportado', 'sobre implantes'],
  'soporte:sobre diente': ['dentosoportada', 'dentosoportado', 'sobre diente natural'],
  'tipo-doe:con aleta palatina': ['aleta palatina'],
  'alcance:solo diseno': ['solo el diseno', 'diseno solamente'],
  'alcance:solo impresion': ['solo imprimir', 'solo la impresion', 'impresion solamente'],
  'presentacion:kit 4 tamanos': ['kit', 'kit de tamanos'],
  'tipo-modelo:operatoria': ['para operatoria'],
};

/** Por código del atributo: otra forma de nombrarlo (la etiqueta ya se reconoce). */
export const ATTRIBUTE_SPOKEN: Record<string, string[]> = {
  'avance-mm': ['avance'],
  'descenso-mm': ['descenso', 'apertura'],
  'sistema-implante': ['sistema', 'implante marca', 'marca del implante'],
  'refuerzo-metalico': ['refuerzo'],
  'fecha-cirugia': ['fecha de la cirugia', 'cirugia el', 'la cirugia es'],
  'numeros-alineadores': ['alineadores numero', 'numeros'],
  'tipo-oclusion': ['oclusion'],
};

export const CHANNEL_SPOKEN: Record<LabRequestChannel, string[]> = {
  whatsapp: ['whatsapp', 'guasap', 'wasap'],
  phone: ['telefono', 'llamada', 'llamada telefonica', 'llamaron'],
  email: ['mail', 'mails', 'correo', 'correo electronico', 'email', 'e mail'],
  in_person: ['presencial', 'en persona', 'mostrador'],
  ci_referral: ['derivacion', 'derivada', 'derivado', 'clinica imagen', 'orden de estudio', 'orden de estudios'],
};

export const ORIGIN_SPOKEN: Record<LabRequestOrigin, string[]> = {
  new: ['origen nuevo', 'primera vez'],
  repeat: ['repeticion', 'repetir', 'repetido', 'se repite', 'rehacer', 'hay que rehacerlo'],
  reprint: ['reimpresion', 'reimprimir', 'reimpreso', 'volver a imprimir', 'imprimir de nuevo'],
};

/** "Recibido en el laboratorio": la sede que recibe es el laboratorio. */
export const LAB_SEDE_SPOKEN = ['laboratorio', 'el laboratorio', 'en el laboratorio', 'recibido en el laboratorio', 'lab'];

/** Campos de texto que no salen del catálogo. */
export const TEXT_SPOKEN = {
  indications: ['indicaciones', 'indicacion', 'indica', 'observaciones del trabajo', 'detalle del trabajo'],
  notes: ['notas internas', 'nota interna', 'notas', 'nota', 'observaciones'],
  requiredDate: ['fecha requerida', 'requerida para', 'se necesita para', 'lo necesita para', 'la necesita para', 'para cuando', 'fecha limite'],
  dueDate: ['fecha de entrega', 'entrega', 'entregar', 'se entrega', 'entrega del trabajo'],
} as const;
