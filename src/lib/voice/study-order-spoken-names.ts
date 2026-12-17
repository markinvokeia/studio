import type { StudyOrderChannel } from '@/lib/types';

/**
 * Cómo se dice, y cómo lo escribe el navegador, lo que en el catálogo tiene otro nombre. Los nombres
 * del catálogo se reconocen solos, por cómo suenan: acá va únicamente lo que no alcanza con eso. Para
 * sumar una forma nueva, agregarla a la lista del estudio.
 *
 * `say`: se toma directamente. `ask`: suena a una palabra común, así que primero se pregunta.
 * Las claves son el nombre del catálogo en minúsculas, sin tildes, sin paréntesis ni palabras cortas
 * ("Mano y puño (Carpal)" → "mano puno"): si la clínica no tiene ese estudio, no hacen nada.
 */
export const SERVICE_SPOKEN: Record<string, { say?: string[]; ask?: string[] }> = {
  // Radiografías
  bitewing: { say: ['bywin', 'byte win', 'bite win', 'bike win', 'bitewings', 'aleta de mordida', 'aletas de mordida'] },
  periapical: { say: ['periapicales'] },
  'relevamiento periapical completo': { say: ['periapical completo', 'relevamiento periapical', 'relevamiento'] },
  panoramica: { say: ['radiografia panoramica', 'ortopantomografia'] },
  'telerradiografia perfil': { say: ['radiografia de perfil', 'perfil', 'telerradiografia lateral', 'tele de perfil'] },
  'telerradiografia frontal': { say: ['radiografia frontal', 'frontal', 'tele frontal'] },
  atm: { say: ['articulacion temporomandibular', 'a te eme'] },
  'mano puno': { say: ['carpo', 'radiografia carpal'] },
  // Cefalometrías
  ricketts: { say: ['rickets', 'ricket'] },
  mcnamara: { say: ['mac namara', 'magnamara'] },
  'fundacion gnathos': { say: ['gnathos', 'fundacion natos'] },
  'roth jarabak': { say: ['rod jarabak', 'jarabak', 'roth'] },
  'bjork jarabak': { say: ['biork jarabak', 'jarabak', 'bjork'] },
  trevis: { say: ['trebis', 'travis'] },
  'steiner tweed': { say: ['steiner', 'estainer', 'estainer tuid', 'tweed'], ask: ['stranger things', 'stranger', 'stranger twist'] },
  vto: { say: ['ve te o', 'v t o'] },
  // Fotos
  '2 overjet overbite': { say: ['overjet', 'overyet', 'overyette', 'overbite', 'over jet', 'over bite', 'overjet y overbite'] },
  '3 4 perfil': { say: ['tres cuartos de perfil', 'tres cuartos'] },
  'todas fotografias': { say: ['todas las fotos'] },
  'contacto oclusales': { say: ['contactos oclusales'] },
  // Modelos
  'diagnostico bolton': { say: ['bolton'] },
  'diagnostico moyers': { say: ['moyers', 'myers'] },
  'diagnostico medidas dentarias': { say: ['medidas dentarias'] },
  'impresion modelos trabajo': { say: ['modelos de trabajo', 'modelo de trabajo'] },
  'impresion modelos zocalados': { say: ['modelos zocalados', 'modelo zocalado'] },
  'modelos articulados bisagra posterior': { say: ['modelos articulados', 'modelo articulado'] },
  'duplicado yeso': { say: ['modelo en yeso', 'modelos en yeso'] },
  // Tomografía Cone Beam
  'maxilar completo': { say: ['maxilar'] },
  'mandibula completa': { say: ['mandibula'] },
  hemiarco: { say: ['mi arco', 'hemi arco'] },
  '1 3 piezas': { say: ['una a tres piezas', 'hasta tres piezas'] },
  // Resonancias y biomodelos: dichos sin la sección, estos nombres también son de otra
  'resonancia magnetica atm': { say: ['atm', 'resonancia de atm'] },
  'resonancia magnetica partes blandas': { say: ['partes blandas', 'resonancia de partes blandas'] },
  'biomodelo maxilar superior': { say: ['biomodelo maxilar'] },
  'biomodelo craneo completo': { say: ['biomodelo de craneo'] },
  // Cirugía guiada y otros servicios
  'guia fresa iniciadora': { say: ['guia iniciadora', 'fresa iniciadora'] },
  'solo escaneo': { say: ['escaneo'] },
  'escaneo final ortodoncia placas contencion': { say: ['placa de contencion', 'placas de contencion', 'contencion', 'escaneo final de ortodoncia'] },
  'placas blanqueamiento': { say: ['placa de blanqueamiento', 'blanqueamiento'] },
  'placa neuromiorelajante doe': { say: ['neuromiorelajante', 'placa miorelajante'] },
  'dispositivo avance mandibular': { say: ['avance mandibular'] },
  'diseno sonrisa impresion resina mockup': { say: ['diseno de sonrisa', 'mockup'] },
  'perioguide cirugia gingival': { say: ['perioguide', 'periogaid', 'periodogaite', 'periodogait'] },
  'planeamiento cirugia ortognatica': { say: ['cirugia ortognatica', 'ortognatica'] },
  endoguide: { say: ['endogaid', 'endogaite', 'endogait'] },
};

/** Cómo se nombra cada sección. También sirven de prefijo: "ecografía de ATM", "foto de perfil". */
export const SECTION_SPOKEN: Record<string, string[]> = {
  'RX-INTRA': ['intraoral', 'intraorales', 'intrabucal', 'intrabucales'],
  'EST-EXTRA': ['laminografia'],
  CEFALO: ['cefalometria', 'cefalometrias', 'cefalometrico', 'estudio cefalometrico', 'estudios cefalometricos'],
  FOTO: ['foto', 'fotos', 'fotografia', 'fotografias'],
  'MOD-DIG': ['modelos digitales'],
  ALINEA: ['alineadores', 'alineador', 'ortodoncia invisible'],
  CONEBEAM: ['tomografia', 'tomografias', 'cone beam', 'con bim', 'tomografia cone beam', 'tomo'],
  'CIR-GUIA': ['cirugia guiada'],
  M3DMIX: ['realidad virtual'],
  ECO: ['ecografia', 'ecografias', 'eco'],
  'RESO-MAG': ['resonancia', 'resonancias', 'resonancia magnetica'],
  'IMP-3D': ['biomodelo', 'biomodelos'],
};

/** Por la etiqueta de la opción, en minúsculas y sin tildes. */
export const OPTION_SPOKEN: Record<string, string[]> = {
  superior: ['arriba'],
  inferior: ['abajo'],
  recto: ['recta'],
  festoneado: ['festoneada'],
  'plano de frankfort': ['frankfort', 'frankfurt', 'plano de fanfort'],
  'horizontal verdadero': ['horizontal verdadera'],
  'labios en contacto': ['labios juntos'],
  implante: ['implantes'],
  'sin separacion de tejidos blandos': ['sin separacion'],
};

export const DELIVERY_SPOKEN: Record<string, string[]> = {
  impreso: ['impresa', 'impresos', 'en papel'],
  'imagen cloud': ['imagen claud', 'imagen clau'],
  mail: ['mails', 'correo', 'correo electronico', 'email', 'e mail'],
  medcloud: ['med claud', 'met cloud', 'med clau'],
};

export const CHANNEL_SPOKEN: Partial<Record<StudyOrderChannel, string[]>> = {
  phone: ['telefono', 'llamada', 'llamada telefonica', 'llamo', 'llamaron'],
  in_person: ['presencial', 'persona', 'mostrador'],
  whatsapp: ['whatsapp', 'guasap', 'wasap'],
  email: ['mails', 'mail', 'correo', 'correo electronico', 'email', 'e mail'],
};

/** Por código del campo. La etiqueta de la pantalla ya se reconoce. */
export const TEXT_SPOKEN: Record<string, string[]> = {
  'ortodoncia-marca': ['marca de alineadores', 'sistema de alineadores'],
  'ortodoncia-info-clinica': ['informacion de alineadores', 'informacion clinica'],
  'estudio-cefalo-compu-otros': ['otro estudio cefalometrico'],
  'implante-fecha-cirugia': ['fecha de cirugia'],
  'tomo-elementos-sueltos': ['elementos sueltos'],
  'interes-estudio-tomo': ['interes de la tomografia', 'interes del cone beam'],
  'eco-interes': ['interes de la ecografia'],
  'fotografia-interes': ['interes de la foto'],
  'color-protector': ['color del protector'],
  'indiacion-opt': ['indicacion de la panoramica', 'indicacion de la opt'],
};

/** La aclaración de la orden. */
export const NOTES_SPOKEN = ['aclaracion', 'aclaraciones', 'nota', 'notas', 'observacion', 'observaciones', 'comentario'];
