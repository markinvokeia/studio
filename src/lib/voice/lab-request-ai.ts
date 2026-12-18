import { requestInterpretation } from '@/lib/voice/ai';
import { registerVoiceDomain } from '@/lib/voice/registry';
import {
  buildLabRequestAiContext, LAB_REQUEST_VOICE_DOMAIN, sanitizeLabRequestAiResult,
  type LabRequestAiResult, type LabRequestAiState,
} from '@/lib/voice/lab-request-ai-result';
import type { LabDictationCatalog } from '@/lib/voice/lab-request-dictation';

import type { VoiceInterpretation } from '@/lib/types';

export * from '@/lib/voice/lab-request-ai-result';

/** El catálogo y el estado con que se armó el último pedido: `sanitize` revalida contra eso. */
let lastRequest: { catalog: LabDictationCatalog; state: LabRequestAiState } | null = null;

registerVoiceDomain<LabRequestAiResult>({
  id: LAB_REQUEST_VOICE_DOMAIN,
  ai: { sanitize: (raw) => sanitizeLabRequestAiResult(raw, lastRequest?.catalog ?? null, lastRequest?.state) },
});

/** La frase que el intérprete local no entendió, al agente. */
export function askLabRequestAgent(
  text: string,
  { catalog, state, locale, signal }: { catalog: LabDictationCatalog; state: LabRequestAiState; locale: string; signal?: AbortSignal },
): Promise<VoiceInterpretation<LabRequestAiResult>> {
  lastRequest = { catalog, state };
  return requestInterpretation<LabRequestAiResult>(LAB_REQUEST_VOICE_DOMAIN, text, {
    locale, signal, context: buildLabRequestAiContext(catalog, state),
  });
}
