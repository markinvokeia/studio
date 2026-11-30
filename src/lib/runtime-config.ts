export interface RuntimeConfig {
  apiUrl: string;
  licenseKey: string;
  masterSec: string;
  clientId: string;
  eventPusherKey: string;
  eventPusherUrl: string;
  studyOrderChatter: string;
  appEnv: string;
  showTestEnvBanner: string;
}

declare global {
  interface Window {
    __INVOKEIA_RUNTIME_CONFIG__?: Partial<RuntimeConfig>;
  }
}

const FALLBACK_API_URL = 'https://n8n-project-n8n.7ig1i3.easypanel.host';

function getRuntimeConfig(): Partial<RuntimeConfig> {
  if (typeof window !== 'undefined') {
    return window.__INVOKEIA_RUNTIME_CONFIG__ ?? {};
  }

  return {
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
    licenseKey: process.env.NEXT_PUBLIC_LICENSE_KEY,
    masterSec: process.env.NEXT_PUBLIC_MASTER_SEC,
    clientId: process.env.NEXT_PUBLIC_CLIENT_ID,
    eventPusherKey: process.env.NEXT_PUBLIC_EVENT_PUSHER_KEY,
    eventPusherUrl: process.env.NEXT_PUBLIC_EVENT_PUSHER_URL,
    studyOrderChatter: process.env.NEXT_PUBLIC_STUDY_ORDER_CHATTER,
    appEnv: process.env.NEXT_PUBLIC_APP_ENV,
    showTestEnvBanner: process.env.NEXT_PUBLIC_SHOW_TEST_ENV_BANNER,
  };
}

export function getApiUrl(): string {
  return getRuntimeConfig().apiUrl || process.env.NEXT_PUBLIC_API_URL || FALLBACK_API_URL;
}

export function getWebhookBaseUrl(): string {
  return `${getApiUrl()}/webhook`;
}

export function getLicenseKey(): string {
  return getRuntimeConfig().licenseKey || process.env.NEXT_PUBLIC_LICENSE_KEY || '';
}

export function getMasterSec(): string {
  return getRuntimeConfig().masterSec || process.env.NEXT_PUBLIC_MASTER_SEC || '';
}

export function getClientId(): string {
  return getRuntimeConfig().clientId || process.env.NEXT_PUBLIC_CLIENT_ID || '';
}

export function getEventPusherKey(): string {
  return getRuntimeConfig().eventPusherKey || process.env.NEXT_PUBLIC_EVENT_PUSHER_KEY || '';
}

/**
 * Base URL (origin) del servidor de eventos SSE. Si no se define, el stream usa
 * una ruta relativa (`/events/stream`) contra el mismo origen del frontend,
 * resuelta por el reverse proxy. Si se define, debe ser solo el origen
 * (ej. `https://events.invokeia.com`), sin el path `/events/stream`.
 */
export function getEventPusherUrl(): string {
  return getRuntimeConfig().eventPusherUrl || process.env.NEXT_PUBLIC_EVENT_PUSHER_URL || '';
}


/**
 * Chatter de las órdenes de estudio (mensajes, notas y seguidores):
 *   - `live`: contra los endpoints de n8n (requiere el script 132 y los workflows del chatter).
 *   - `mock`: demo con datos de prueba guardados en el navegador; la bitácora es la real.
 *   - `off`: sin chatter, la pestaña Actividad muestra la línea de tiempo de siempre.
 * Sin valor (o con uno desconocido) es `mock`, hasta que el backend esté desplegado.
 */
export type StudyOrderChatterMode = 'live' | 'mock' | 'off';

export function getStudyOrderChatterMode(): StudyOrderChatterMode {
  const value = (getRuntimeConfig().studyOrderChatter || process.env.NEXT_PUBLIC_STUDY_ORDER_CHATTER || '').trim().toLowerCase();
  return value === 'live' || value === 'off' ? value : 'mock';
}

export type TestEnvironment = 'test' | 'qa' | 'staging';

const TEST_ENVIRONMENTS: readonly TestEnvironment[] = ['test', 'qa', 'staging'];
const PRODUCTION_ENVIRONMENTS = ['production', 'prod'];

/** Ambiente del despliegue (`NEXT_PUBLIC_APP_ENV`), normalizado a minúsculas. Vacío si no está definido. */
export function getAppEnv(): string {
  return (getRuntimeConfig().appEnv || process.env.NEXT_PUBLIC_APP_ENV || '').trim().toLowerCase();
}

/**
 * Ambiente de pruebas en el que se muestra el aviso "ambiente de pruebas", o `null` si no se muestra.
 * Producción gana siempre: aunque `NEXT_PUBLIC_SHOW_TEST_ENV_BANNER` esté en `true`, ahí devuelve `null`.
 * Se muestra solo si el ambiente es test, qa o staging **y** el flag vale exactamente `true`;
 * cualquier valor ausente o desconocido lo deja apagado.
 */
export function getTestEnvironmentIndicator(): TestEnvironment | null {
  const env = getAppEnv();
  if (PRODUCTION_ENVIRONMENTS.includes(env)) return null;
  if (!TEST_ENVIRONMENTS.includes(env as TestEnvironment)) return null;

  const flag = (getRuntimeConfig().showTestEnvBanner || process.env.NEXT_PUBLIC_SHOW_TEST_ENV_BANNER || '')
    .trim()
    .toLowerCase();
  return flag === 'true' ? (env as TestEnvironment) : null;
}
