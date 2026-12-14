import api, { REQUEST_TIMEOUT_MS } from '@/services/api';

import type {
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

export function mapSandboxMessage(raw: any): WhatsappSandboxMessage | null {
  if (!raw || !SENDERS.includes(raw.sender)) return null;
  const id = Number(raw.id);
  if (!id) return null;
  return {
    id,
    sender: raw.sender,
    text: String(raw.text ?? ''),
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

export async function sendSandboxMessage(
  sessionId: string,
  text: string,
  configOverride: WhatsappSandboxConfigOverride | null,
): Promise<SandboxReply> {
  const data = unwrap(
    await api.post(
      API_ROUTES.WHATSAPP_AGENT_SANDBOX.MESSAGE,
      { session_id: sessionId, text, config_override: configOverride },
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
