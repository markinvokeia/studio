import { getVoiceDetail, type VoiceDetailAction } from '@/lib/voice/detail-actions';
import { registerVoiceCommand } from '@/lib/voice/registry';

import type { VoiceCard, VoiceCommandContext } from '@/lib/types';

/**
 * Cambiar el estado del registro abierto en el detalle, por voz: "validala", "asignala a
 * producción", "llegó el paciente", "entregada", "¿qué puedo hacer?". Solo lo que el detalle ofrece
 * en ese momento (useVoiceDetailActions): las mismas reglas, permisos y diálogos que sus botones.
 * Lo que cambia el estado al toque se confirma de palabra; lo que tiene diálogo (anular, pedir
 * aclaración, asignar…) lo abre, y se confirma ahí.
 */

export const STUDY_ORDER_DETAIL_VOICE_DOMAIN = 'study_order_detail';
export const LAB_REQUEST_DETAIL_VOICE_DOMAIN = 'lab_request_detail';

const HELP = 'help';

/** Lo que sobra alrededor del verbo: cortesía y cómo se nombra el registro. */
const FILLERS = [
  /^(por favor|che|bueno|dale|ok|okey) /,
  /^(quiero|quisiera|necesito|hay que|tengo que|vamos a|voy a|podes|puedes|podrias) /,
  / (por favor|ahora|ya mismo)$/,
  / (esta|la|el|este) (orden|orden de estudio|solicitud|pedido|nota de pedido|np)( de estudio)?$/,
  / (la|el) (orden|solicitud|pedido)$/,
];

function core(normalized: string): string {
  let text = normalized;
  for (let changed = true; changed;) {
    changed = false;
    for (const filler of FILLERS) {
      const next = text.replace(filler, ' ').trim();
      // Nunca deja la frase vacía ("la orden" sola no es un pedido).
      if (next !== text && next) { text = next; changed = true; }
    }
  }
  return text;
}

const HELP_PHRASE = /^((que|cuales) (puedo|se puede|podemos) hacer( con (esta|esto|la|el) \w+)?|que (acciones|opciones) (hay|tengo|tiene)|opciones|acciones|ayuda)$/;

/** Frases (ya sin relleno) → acción. Voseo, tú e infinitivo. */
const STUDY_ORDER_PHRASES: Array<[string, RegExp]> = [
  ['confirm', /^(confirma(r|la)?|confirmala|envia(r|la)?|mand(a|ar|ala))$/],
  ['pending', /^((marca(r|la)?|pasa(r|la)?|deja(r|la)?|pone(r|la)?|ponela)( (como|en|a))? )?(agenda pendiente|pendiente( de agendar| de agenda| de turno)?)$/],
  ['schedule', /^(agenda(r|la)?|dale turno|dar(le)? (un )?turno|reserva(r|le)? (un )?turno|busca(r)? (un )?turno)$/],
  ['arrive', /^((marca(r)?|registra(r)?|da(r)?) (la )?llegada|(ha )?(llego|llegado)( el paciente| la paciente)?|(el |la )?paciente (ha llegado|llego|presente|esta aca|esta aqui|ya esta)|presente)$/],
  ['start', /^(empeza(r)?|empieza|inicia(r)?|comenza(r)?|comienza|arranca(r)?|atende(r)?|atiende)( el estudio| la atencion| con el estudio)?$/],
  ['finish', /^(termina(r)?|finaliza(r)?|completa(r)?|termino( el estudio)?|marca(r)? (como )?(completad[ao]|terminad[ao]|finalizad[ao]))( el estudio| la atencion)?$/],
  ['deliver', /^(entrega(r|la|da)?|entregala|marca(r|la)? (como )?entregada|(ya )?se entrego|ya (la )?entregamos)( los resultados| el resultado| el informe)?$/],
  ['ack', /^(toma(r|la)?|tomala|la tomo|me la (quedo|tomo))$/],
  ['cancel', /^(anula(r|la)?|anulala|cancela(r|la)?|cancelala)$/],
  ['undoArrive', /^(deshace(r)?|deshaz|desmarca(r)?|quita(r)?|saca(r)?) (la )?llegada$/],
  ['undoStart', /^(deshace(r)?|deshaz|desmarca(r)?) (el )?(inicio|comienzo)$/],
  ['undoFinish', /^(deshace(r)?|deshaz|desmarca(r)?) (el )?(final|fin|termino|terminado|completado)$/],
];

const LAB_REQUEST_PHRASES: Array<[string, RegExp]> = [
  ['receive', /^((marca(r|la)?|pasa(r|la)?|pone(r|la)?)( (como|en|a))? )?recibida$|^(recibi(r|la|mos)?|recibila|la recibi(mos)?|ya (la )?recibimos|llego)$/],
  ['clarify', /^(pedi(r|le)?|pide|pidele|solicita(r)?) (una )?aclaracion( al (odontologo|doctor|dentista))?$|^(aclaracion|en espera de aclaracion|pone(r|la)? en (espera|aclaracion)|ponela en (espera|aclaracion))$/],
  ['resolve', /^(resolve(r|la)?|resuelve|resuelta|resolver (la )?aclaracion|(ya )?(se )?aclaro|aclarada|marca(r|la)? (como )?(resuelta|aclarada))$/],
  ['validate', /^(valida(r|la|da)?|validala|marca(r|la)? (como )?validada)$/],
  ['assign', /^(asigna(r|la)?|asignala|manda(r|la)?|mandala|pasa(r|la)?|pasala|envia(r|la)?|enviala)( a produccion)?$|^a produccion$/],
  ['reopen', /^(reabri(r|la)?|reabre(la)?|reabrila|volve(r)? a abrir(la)?|vuelve a abrir(la)?|abrila de nuevo)$/],
  ['cancel', /^(cancela(r|la)?|cancelala|anula(r|la)?|anulala)$/],
];

const PHRASES: Record<string, Array<[string, RegExp]>> = {
  [STUDY_ORDER_DETAIL_VOICE_DOMAIN]: STUDY_ORDER_PHRASES,
  [LAB_REQUEST_DETAIL_VOICE_DOMAIN]: LAB_REQUEST_PHRASES,
};

/** Qué acción pide la frase en ese módulo, o null. Exportada para probarla. */
export function parseDetailStatus(domain: string, normalized: string): string | null {
  const text = core(normalized);
  if (HELP_PHRASE.test(text)) return HELP;
  return PHRASES[domain]?.find(([, phrase]) => phrase.test(text))?.[0] ?? null;
}

const list = (actions: VoiceDetailAction[]) => Array.from(new Set(actions.map((a) => a.label))).join(', ');

async function runDetailStatus(domain: string, key: string, ctx: VoiceCommandContext) {
  const { t } = ctx;
  const detail = getVoiceDetail(domain);
  const fallbackTitle = t(domain === LAB_REQUEST_DETAIL_VOICE_DOMAIN ? 'VoiceCommands.detail.labRequest' : 'VoiceCommands.detail.studyOrder');
  if (!detail) {
    const message = t(domain === LAB_REQUEST_DETAIL_VOICE_DOMAIN ? 'VoiceCommands.detail.noLabRequest' : 'VoiceCommands.detail.noStudyOrder');
    await ctx.finish({ title: fallbackTitle, message, tone: 'info' }, message);
    return;
  }
  const base: VoiceCard = { title: detail.title };
  const usable = detail.actions.filter((a) => !a.disabledReason);

  if (key === HELP) {
    const message = usable.length > 0
      ? t('VoiceCommands.detail.available', { actions: list(usable) })
      : t('VoiceCommands.detail.nothingAvailable');
    await ctx.finish({ ...base, message, tone: 'info' }, message);
    return;
  }

  const matches = detail.actions.filter((a) => a.key === key);
  if (matches.length === 0) {
    const message = usable.length > 0
      ? t('VoiceCommands.detail.notAvailable', { actions: list(usable) })
      : t('VoiceCommands.detail.notAvailableNone');
    await ctx.finish({ ...base, message, tone: 'info' }, message);
    return;
  }

  // Una por cita: con más de una, cuál.
  let action = matches[0];
  if (matches.length > 1) {
    const question = t('VoiceCommands.detail.which');
    const index = await ctx.choose(
      { ...base, message: question, tone: 'info', choices: matches.map((a) => ({ label: a.label })) },
      `${question} ${matches.map((a, i) => `${i + 1}: ${a.label}`).join('. ')}.`,
    );
    action = matches[index];
  }

  if (action.disabledReason) {
    await ctx.finish({ ...base, message: action.disabledReason, tone: 'error' }, action.disabledReason);
    return;
  }

  if (action.mode === 'direct') {
    const speech = t('VoiceCommands.detail.confirm', { action: action.label, title: detail.title });
    const confirmed = await ctx.confirm({ ...base, message: action.label, tone: 'confirm' }, speech);
    if (!confirmed) {
      await ctx.finish({ ...base, message: t('VoiceCommands.nothingChanged'), tone: 'info' }, t('VoiceCommands.nothingChanged'));
      return;
    }
    ctx.show({ ...base, message: t('VoiceCommands.detail.working', { action: action.label }), tone: 'info' });
  }

  const result = await action.run();
  if (action.mode === 'dialog') {
    const message = t('VoiceCommands.detail.dialogOpened', { action: action.label });
    await ctx.finish({ ...base, message, tone: 'info' }, message);
    return;
  }
  if (action.mode === 'navigate') {
    const message = t('VoiceCommands.detail.navigating', { action: action.label });
    await ctx.finish({ ...base, message, tone: 'success' }, message);
    return;
  }
  // false o sin resultado: no se aplicó (la pantalla ya mostró el error).
  if (result === false || result === undefined || result === null) {
    const message = t('VoiceCommands.detail.failed', { action: action.label });
    await ctx.finish({ ...base, message, tone: 'error' }, message);
    return;
  }
  const message = t('VoiceCommands.detail.done', { action: action.label });
  await ctx.finish({ ...base, message, tone: 'success' }, message);
}

for (const domain of [STUDY_ORDER_DETAIL_VOICE_DOMAIN, LAB_REQUEST_DETAIL_VOICE_DOMAIN]) {
  registerVoiceCommand<string>({
    id: `${domain}.status`,
    domain,
    match: (normalized) => parseDetailStatus(domain, normalized),
    run: (key, ctx) => runDetailStatus(domain, key, ctx),
  });
}
