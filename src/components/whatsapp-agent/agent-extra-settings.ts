import { isValidPhoneNumber } from 'libphonenumber-js';

import type { SystemConfiguration } from '@/lib/types';

/**
 * Claves de system_configurations que lee el workflow de n8n "Whats App" (y, las del modo de
 * prueba, también "Alert WhatsApp Auto-Send") y que no tenían pantalla. Cada parse reproduce lo
 * que hace el workflow con la clave ausente o ilegible, así la pantalla muestra lo que de verdad
 * aplica; y cada serialize escribe un valor que el workflow puede castear (::boolean, ::int).
 */
export interface AgentExtraSettings {
    /** whatsapp_audio_transcription_enabled: transcribe audios de pacientes y del equipo (script 190). */
    audioTranscription: boolean;
    /** whatsapp_templates_enabled: envío manual de plantillas de WhatsApp desde la app. */
    templatesEnabled: boolean;
    /** whatsapp_test_mode_enabled: el agente y las alertas automáticas solo atienden/envían a la lista. */
    testMode: boolean;
    /** whatsapp_test_phone_whitelist: números separados por coma. */
    testWhitelist: string[];
    /** whatsapp_test_calendar_source_id: calendario donde busca horarios y agenda en modo de prueba. */
    testCalendarId: string;
    /** whatsapp_landing_agent_enabled: solo desarrollo (ver landingAvailable). */
    landingEnabled: boolean;
    /** whatsapp_handoff_timeout_minutes: pausa cuando el paciente pide una persona. */
    handoffMinutes: string;
    /** whatsapp_staff_takeover_pause_minutes: pausa desde el último mensaje escrito por el equipo. */
    takeoverMinutes: string;
    /** whatsapp_followup_enabled: recordatorio cuando el paciente deja de responder. */
    followupEnabled: boolean;
    /** whatsapp_followup_delay_hours */
    followupHours: string;
    /** whatsapp_agent_appointment_color: color de las citas que agenda el agente ('' = el del calendario). */
    appointmentColor: string;
    /** whatsapp_agent_debounce_seconds: espera para juntar mensajes seguidos. */
    debounceSeconds: string;
    /** whatsapp_orders_media_debounce_seconds: espera cuando llega una foto o PDF de orden. */
    mediaDebounceSeconds: string;
    /** whatsapp_agent_lock_timeout_seconds: tiempo máximo que una respuesta bloquea la conversación. */
    lockTimeoutSeconds: string;
}

export type AgentExtraField = keyof AgentExtraSettings;

interface Descriptor<K extends AgentExtraField> {
    key: string;
    dataType: SystemConfiguration['data_type'];
    description: string;
    parse: (raw: string | undefined) => AgentExtraSettings[K];
    serialize: (value: AgentExtraSettings[K]) => string;
}

// Igual que Postgres con ::boolean.
const PG_TRUE = ['true', 't', 'yes', 'y', 'on', '1'];
const PG_FALSE = ['false', 'f', 'no', 'n', 'off', '0'];
const pgBoolean = (fallback: boolean) => (raw: string | undefined): boolean => {
    const v = raw?.trim().toLowerCase();
    if (v && PG_TRUE.includes(v)) return true;
    if (v && PG_FALSE.includes(v)) return false;
    return fallback;
};
const boolString = (value: boolean) => (value ? 'true' : 'false');

const integer = (fallback: number) => (raw: string | undefined): string => {
    const v = raw?.trim() ?? '';
    return /^\d{1,6}$/.test(v) ? String(Number(v)) : String(fallback);
};
const integerString = (value: string) => String(Number(value.trim()));

export const NUMBER_RANGES = {
    handoffMinutes: { min: 5, max: 1440 },
    takeoverMinutes: { min: 5, max: 1440 },
    followupHours: { min: 1, max: 168 },
    debounceSeconds: { min: 0, max: 120 },
    // El workflow además topa este valor en 300.
    mediaDebounceSeconds: { min: 0, max: 300 },
    lockTimeoutSeconds: { min: 30, max: 600 },
} as const satisfies Partial<Record<AgentExtraField, { min: number; max: number }>>;

export type NumberField = keyof typeof NUMBER_RANGES;

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

type Descriptors = { [K in AgentExtraField]: Descriptor<K> };

export const EXTRA_DESCRIPTORS: Descriptors = {
    audioTranscription: {
        key: 'whatsapp_audio_transcription_enabled',
        dataType: 'boolean',
        description: 'Transcribe con OpenAI los audios de WhatsApp de pacientes y del equipo (los guarda como texto en el historial y en la memoria del agente). Solo con true; sin la clave o con false no se transcribe.',
        // El workflow solo acepta exactamente 'true' (lower/trim).
        parse: (raw) => raw?.trim().toLowerCase() === 'true',
        serialize: boolString,
    },
    templatesEnabled: {
        key: 'whatsapp_templates_enabled',
        dataType: 'boolean',
        description: 'Habilita el envío manual de plantillas de WhatsApp desde la app.',
        parse: pgBoolean(true),
        serialize: boolString,
    },
    testMode: {
        key: 'whatsapp_test_mode_enabled',
        dataType: 'boolean',
        description: 'Modo de prueba de WhatsApp: el agente solo atiende y las alertas automáticas solo se envían a los números de whatsapp_test_phone_whitelist.',
        parse: pgBoolean(false),
        serialize: boolString,
    },
    testWhitelist: {
        key: 'whatsapp_test_phone_whitelist',
        dataType: 'string',
        description: 'Números habilitados en el modo de prueba de WhatsApp, separados por coma.',
        parse: (raw) => (raw ?? '').split(',').map((p) => p.trim()).filter(Boolean),
        serialize: (list) => list.join(','),
    },
    testCalendarId: {
        key: 'whatsapp_test_calendar_source_id',
        dataType: 'number',
        description: 'Calendario donde el agente de WhatsApp busca horarios y agenda mientras está el modo de prueba.',
        parse: (raw) => (raw ?? '').trim(),
        serialize: (value) => value.trim(),
    },
    landingEnabled: {
        key: 'whatsapp_landing_agent_enabled',
        dataType: 'boolean',
        description: 'Solo desarrollo: con el modo de prueba activo, los números fuera de la lista los atiende el asistente del sitio web.',
        parse: pgBoolean(false),
        serialize: boolString,
    },
    handoffMinutes: {
        key: 'whatsapp_handoff_timeout_minutes',
        dataType: 'number',
        description: 'Minutos que una conversación de WhatsApp permanece en manos de un humano antes de que el agente vuelva a responder automáticamente.',
        parse: integer(60),
        serialize: integerString,
    },
    takeoverMinutes: {
        key: 'whatsapp_staff_takeover_pause_minutes',
        dataType: 'number',
        description: 'Minutos que el agente de WhatsApp permanece pausado desde el último mensaje que un humano del equipo le escribió manualmente a un paciente. Se renueva con cada mensaje humano nuevo.',
        parse: integer(60),
        serialize: integerString,
    },
    followupEnabled: {
        key: 'whatsapp_followup_enabled',
        dataType: 'boolean',
        description: 'Envía un mensaje de seguimiento cuando el paciente deja de responder una conversación pendiente con el agente de WhatsApp.',
        parse: pgBoolean(true),
        serialize: boolString,
    },
    followupHours: {
        key: 'whatsapp_followup_delay_hours',
        dataType: 'number',
        description: 'Horas sin respuesta del paciente antes de enviar el mensaje de seguimiento del agente de WhatsApp.',
        parse: integer(4),
        serialize: integerString,
    },
    appointmentColor: {
        key: 'whatsapp_agent_appointment_color',
        dataType: 'string',
        description: 'Color de las citas que agenda el agente de WhatsApp; vacío usa el del calendario.',
        parse: (raw) => (COLOR_RE.test((raw ?? '').trim()) ? (raw ?? '').trim() : ''),
        serialize: (value) => value,
    },
    debounceSeconds: {
        key: 'whatsapp_agent_debounce_seconds',
        dataType: 'number',
        description: 'Segundos que el agente de WhatsApp espera para juntar mensajes seguidos del paciente antes de responder.',
        parse: integer(30),
        serialize: integerString,
    },
    mediaDebounceSeconds: {
        key: 'whatsapp_orders_media_debounce_seconds',
        dataType: 'number',
        description: 'Segundos de espera cuando el lote trae una foto o PDF de orden de estudio (frente y dorso en el mismo lote). Máximo 300.',
        parse: integer(60),
        serialize: integerString,
    },
    lockTimeoutSeconds: {
        key: 'whatsapp_agent_lock_timeout_seconds',
        dataType: 'number',
        description: 'Segundos máximos que una respuesta en curso del agente de WhatsApp bloquea la conversación (evita respuestas dobles).',
        parse: integer(90),
        serialize: integerString,
    },
};

export const EXTRA_FIELDS = Object.keys(EXTRA_DESCRIPTORS) as AgentExtraField[];

export function parseExtraSettings(configs: SystemConfiguration[]): {
    settings: AgentExtraSettings;
    ids: Partial<Record<AgentExtraField, string>>;
    /** La rama del asistente del sitio solo existe en desarrollo: se muestra si la clave está cargada. */
    landingAvailable: boolean;
} {
    const ids: Partial<Record<AgentExtraField, string>> = {};
    const settings = {} as Record<AgentExtraField, unknown>;
    for (const field of EXTRA_FIELDS) {
        const descriptor = EXTRA_DESCRIPTORS[field];
        const cfg = configs.find((c) => c.key === descriptor.key);
        if (cfg) ids[field] = String(cfg.id);
        settings[field] = (descriptor.parse as (raw: string | undefined) => unknown)(cfg?.value);
    }
    return {
        settings: settings as unknown as AgentExtraSettings,
        ids,
        landingAvailable: configs.some((c) => c.key === EXTRA_DESCRIPTORS.landingEnabled.key),
    };
}

export function serializeExtra(field: AgentExtraField, settings: AgentExtraSettings): string {
    return (EXTRA_DESCRIPTORS[field].serialize as (value: unknown) => string)(settings[field]);
}

/** Campos cuyo valor cambió respecto de lo cargado: solo esas claves se escriben. */
export function changedExtraFields(current: AgentExtraSettings, loaded: AgentExtraSettings): AgentExtraField[] {
    return EXTRA_FIELDS.filter((field) => serializeExtra(field, current) !== serializeExtra(field, loaded));
}

/** Número de WhatsApp completo, en formato internacional (+ y solo dígitos), como lo compara el workflow. */
export function normalizeWhitelistPhone(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed || !isValidPhoneNumber(trimmed)) return null;
    return '+' + trimmed.replace(/\D/g, '');
}

export type ExtraErrorCode = 'range' | 'calendarRequired';

export function validateExtraSettings(
    settings: AgentExtraSettings,
    { ordersEnabled }: { ordersEnabled: boolean },
): Partial<Record<AgentExtraField, ExtraErrorCode>> {
    const errors: Partial<Record<AgentExtraField, ExtraErrorCode>> = {};
    for (const field of Object.keys(NUMBER_RANGES) as NumberField[]) {
        // Lo que no se muestra no se valida (queda como estaba).
        if (field === 'mediaDebounceSeconds' && !ordersEnabled) continue;
        if (field === 'followupHours' && !settings.followupEnabled) continue;
        const raw = settings[field].trim();
        const { min, max } = NUMBER_RANGES[field];
        if (!/^\d{1,6}$/.test(raw) || Number(raw) < min || Number(raw) > max) errors[field] = 'range';
    }
    // Sin calendario de prueba el agente no encuentra horarios ni puede agendar. Una lista vacía
    // sí es válida (nadie recibe respuestas ni alertas): la pantalla solo lo advierte.
    if (settings.testMode && !settings.testCalendarId) errors.testCalendarId = 'calendarRequired';
    return errors;
}
