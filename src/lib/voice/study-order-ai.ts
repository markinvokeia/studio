import { requestInterpretation } from '@/lib/voice/ai';
import { registerVoiceDomain } from '@/lib/voice/registry';
import {
    buildStudyOrderAiContext, sanitizeStudyOrderAiResult, STUDY_ORDER_VOICE_DOMAIN,
    type StudyOrderAiResult, type StudyOrderAiState,
} from '@/lib/voice/study-order-ai-result';
import type { DictationCatalog } from '@/lib/voice/study-order-dictation';

import type { VoiceInterpretation } from '@/lib/types';

export * from '@/lib/voice/study-order-ai-result';

/** El catálogo y lo pendiente con que se armó el último pedido: `sanitize` revalida contra eso. */
let lastRequest: { catalog: DictationCatalog; state: StudyOrderAiState } | null = null;

registerVoiceDomain<StudyOrderAiResult>({
    id: STUDY_ORDER_VOICE_DOMAIN,
    ai: { sanitize: (raw) => sanitizeStudyOrderAiResult(raw, lastRequest?.catalog ?? null, lastRequest?.state) },
});

/** La frase que el intérprete local no entendió, al agente. */
export function askStudyOrderAgent(
    text: string,
    { catalog, state, locale, signal }: { catalog: DictationCatalog; state: StudyOrderAiState; locale: string; signal?: AbortSignal },
): Promise<VoiceInterpretation<StudyOrderAiResult>> {
    lastRequest = { catalog, state };
    return requestInterpretation<StudyOrderAiResult>(STUDY_ORDER_VOICE_DOMAIN, text, {
        locale, signal, context: buildStudyOrderAiContext(catalog, state),
    });
}
