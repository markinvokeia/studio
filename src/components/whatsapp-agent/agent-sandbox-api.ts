import api, { REQUEST_TIMEOUT_MS } from '@/services/api';
import { STUDY_ORDER_IMAGE_LIMITS } from '@/services/study-orders';

import type {
  WhatsappSandboxAttachment,
  WhatsappSandboxMessage,
  WhatsappSandboxSender,
  WhatsappSandboxSession,
  WhatsappSandboxStep,
  WhatsappSandboxWarning,
  WhatsappSandboxWarningCode,
  WhatsappSandboxConfigOverride,
} from '@/lib/types';
import { API_ROUTES } from '@/constants/routes';

/**
 * Endpoints del ambiente de prueba del agente (workflow "WhatsApp Agent Sandbox"). El agente corre en
 * "WhatsApp Agent Core", el mismo que atiende WhatsApp: lo que hace (citas, altas) es real.
 */

const SENDERS: readonly WhatsappSandboxSender[] = ['patient', 'bot', 'system'];
const WARNING_CODES: readonly WhatsappSandboxWarningCode[] = [
  'no_phone',
  'shared_phone',
  'resolves_to_other',
  'number_registered',
  'inactive_patient',
];

/** Una respuesta del agente: busca disponibilidad, agenda, consulta la cuenta… Puede tardar. */
export const SANDBOX_MESSAGE_TIMEOUT_MS = REQUEST_TIMEOUT_MS.longRunning;

/** Los mismos límites que valida el workflow (y que los archivos que llegan por WhatsApp). */
export const SANDBOX_FILE_LIMITS = { ...STUDY_ORDER_IMAGE_LIMITS, maxFiles: 6 } as const;

function unwrap(responseData: unknown): Record<string, any> {
  const envelope = Array.isArray(responseData) ? responseData[0] : responseData;
  const record = (envelope ?? {}) as Record<string, any>;
  return (record.json?.data ?? record.data ?? record) || {};
}

function mapStep(raw: any): WhatsappSandboxStep {
  return {
    tool: String(raw?.tool ?? ''),
    input: raw?.input ?? null,
    output: typeof raw?.output === 'string' ? raw.output : JSON.stringify(raw?.output ?? null),
  };
}

function mapAttachment(raw: any): WhatsappSandboxAttachment {
  return { name: String(raw?.name ?? ''), mime: String(raw?.mime ?? ''), size: Number(raw?.size) || 0 };
}

export function mapSandboxMessage(raw: any): WhatsappSandboxMessage | null {
  if (!raw || !SENDERS.includes(raw.sender)) return null;
  const id = Number(raw.id);
  if (!id) return null;
  return {
    id,
    sender: raw.sender,
    text: String(raw.text ?? ''),
    attachments: Array.isArray(raw.attachments) ? raw.attachments.map(mapAttachment) : [],
    steps: Array.isArray(raw.steps) ? raw.steps.map(mapStep) : [],
    error: raw.error ? String(raw.error) : null,
    created_at: String(raw.created_at ?? ''),
  };
}

function mapWarning(raw: any): WhatsappSandboxWarning | null {
  if (!raw || !WARNING_CODES.includes(raw.code)) return null;
  return {
    code: raw.code,
    count: raw.count != null ? Number(raw.count) : undefined,
    name: typeof raw.name === 'string' ? raw.name : undefined,
  };
}

function mapSession(raw: any): WhatsappSandboxSession | null {
  if (!raw?.id) return null;
  return {
    id: String(raw.id),
    patient_id: raw.patient_id ? String(raw.patient_id) : null,
    patient_name: raw.patient_name ? String(raw.patient_name) : null,
    phone: raw.phone ? String(raw.phone) : null,
    identity_mode: raw.identity_mode === 'patient' ? 'patient' : 'phone',
    agent_paused: raw.agent_paused === true,
    warnings: Array.isArray(raw.warnings)
      ? raw.warnings.map(mapWarning).filter((w: WhatsappSandboxWarning | null): w is WhatsappSandboxWarning => !!w)
      : [],
    created_at: String(raw.created_at ?? ''),
  };
}

const mapMessages = (list: unknown): WhatsappSandboxMessage[] =>
  (Array.isArray(list) ? list : [])
    .map(mapSandboxMessage)
    .filter((m): m is WhatsappSandboxMessage => !!m);

export interface SandboxConversation {
  session: WhatsappSandboxSession | null;
  messages: WhatsappSandboxMessage[];
}

/** La sesión pedida o, sin id, la última del usuario (para retomar al volver a la pantalla). */
export async function fetchSandboxConversation(sessionId: string | null, signal?: AbortSignal): Promise<SandboxConversation> {
  const query: Record<string, string> = {};
  if (sessionId) query.session_id = sessionId;
  const data = unwrap(await api.get(API_ROUTES.WHATSAPP_AGENT_SANDBOX.SESSION, query, undefined, { signal }));
  return { session: mapSession(data.session), messages: mapMessages(data.messages) };
}

/** Abre una conversación nueva como un paciente o como un número sin registrar. */
export async function createSandboxSession(target: { patientId: string } | { phone: string }): Promise<WhatsappSandboxSession> {
  const body = 'patientId' in target ? { patient_id: target.patientId } : { phone: target.phone };
  const data = unwrap(
    await api.post(API_ROUTES.WHATSAPP_AGENT_SANDBOX.SESSIONS, body, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation }),
  );
  const session = mapSession(data.session);
  if (!session) throw new Error('Invalid session response');
  return session;
}

export interface SandboxReply {
  patientMessage: WhatsappSandboxMessage | null;
  /** null con el agente pausado: el mensaje quedó guardado y nadie respondió. */
  message: WhatsappSandboxMessage | null;
  agentPaused: boolean;
  /** El agente dejó algo pendiente (en WhatsApp dispararía el seguimiento). */
  pending: boolean;
}

/** Con archivos (foto o PDF de una orden) el mensaje va como multipart y lo atiende el agente de órdenes. */
export async function sendSandboxMessage(
  sessionId: string,
  text: string,
  configOverride: WhatsappSandboxConfigOverride | null,
  files: File[] = [],
): Promise<SandboxReply> {
  let body: FormData | Record<string, unknown> = { session_id: sessionId, text, config_override: configOverride };
  if (files.length > 0) {
    body = new FormData();
    body.append('session_id', sessionId);
    body.append('text', text);
    if (configOverride) body.append('config_override', JSON.stringify(configOverride));
    files.forEach((file, index) => (body as FormData).append(`file${index}`, file, file.name));
  }
  const data = unwrap(
    await api.post(
      API_ROUTES.WHATSAPP_AGENT_SANDBOX.MESSAGE,
      body,
      undefined,
      undefined,
      { timeoutMs: SANDBOX_MESSAGE_TIMEOUT_MS },
    ),
  );
  return {
    patientMessage: mapSandboxMessage(data.patient_message),
    message: mapSandboxMessage(data.message),
    agentPaused: data.agent_paused === true,
    pending: data.pending === true,
  };
}

const REPLY_POLL_MS = 5_000;
const REPLY_WAIT_MS = 180_000;

/**
 * La conexión se cortó sin que el workflow respondiera (un proxy, la red o el timeout): leer una orden
 * puede tardar más que eso, y el agente sigue trabajando. Relee la conversación hasta que aparezca la
 * respuesta. null = el mensaje nunca llegó, así que se puede volver a enviar.
 */
export async function waitForSandboxReply(sessionId: string, lastSeenId: number): Promise<SandboxConversation | null> {
  const deadline = Date.now() + REPLY_WAIT_MS;
  for (;;) {
    const conversation = await fetchSandboxConversation(sessionId);
    const fresh = conversation.messages.filter((m) => m.id > lastSeenId);
    if (fresh.length === 0) return null;
    const answered = fresh.some((m) => m.sender !== 'patient');
    if (answered || Date.now() >= deadline) return conversation;
    await new Promise((resolve) => setTimeout(resolve, REPLY_POLL_MS));
  }
}

export async function resumeSandboxSession(sessionId: string): Promise<WhatsappSandboxSession> {
  const data = unwrap(
    await api.post(
      API_ROUTES.WHATSAPP_AGENT_SANDBOX.RESUME,
      { session_id: sessionId },
      undefined,
      undefined,
      { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
    ),
  );
  const session = mapSession(data.session);
  if (!session) throw new Error('Invalid session response');
  return session;
}

/** Código de error del workflow (WA_SANDBOX_*) si vino uno. */
export function sandboxErrorCode(error: unknown): string | null {
  const data = (error as { data?: { error_code?: unknown } } | null)?.data;
  return typeof data?.error_code === 'string' ? data.error_code : null;
}
