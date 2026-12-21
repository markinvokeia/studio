import type { SystemConfiguration } from '@/lib/types';

/**
 * Reglas de la clínica para el agente de WhatsApp (json { do, dont } en system_configurations).
 * El flujo "Whats App" las lee en cada mensaje y las agrega al prompt ("Build Agent Context") y al
 * recordatorio de seguimiento ("Build Followup Rules"). Sin la clave, o vacías, no cambia nada.
 */
export interface AgentInstructions {
    /** Cómo atender: tono, qué detallar, qué responder a qué, campañas. */
    do: string;
    /** Lo que nunca debe hacer, permitir ni informar. */
    dont: string;
}

export const INSTRUCTIONS_KEY = 'whatsapp_agent_instructions';
/** Por caja. Mismo tope que aplica el flujo: el texto viaja en cada respuesta del agente. */
export const INSTRUCTIONS_MAX_LENGTH = 4000;

export const DEFAULT_INSTRUCTIONS: AgentInstructions = { do: '', dont: '' };

export function parseInstructions(configs: SystemConfiguration[]): AgentInstructions {
    const raw = configs.find((c) => c.key === INSTRUCTIONS_KEY)?.value;
    if (!raw) return DEFAULT_INSTRUCTIONS;
    try {
        const parsed = JSON.parse(raw);
        return {
            do: typeof parsed?.do === 'string' ? parsed.do : '',
            dont: typeof parsed?.dont === 'string' ? parsed.dont : '',
        };
    } catch {
        return DEFAULT_INSTRUCTIONS;
    }
}

export function serializeInstructions(value: AgentInstructions): string {
    return JSON.stringify({ do: value.do.trim(), dont: value.dont.trim() });
}
