'use client';

import * as React from 'react';

import { setVoiceDetailSource, type VoiceDetailTarget } from '@/lib/voice/detail-actions';

/**
 * Publica para los comandos de voz las acciones de estado que este detalle ofrece ahora. Se
 * retiran al desmontarlo o con `target` null (sin registro cargado, o en solo lectura).
 */
export function useVoiceDetailActions(domain: string, target: VoiceDetailTarget | null) {
  const sourceId = React.useId();
  React.useEffect(() => {
    setVoiceDetailSource(domain, sourceId, target);
  }, [domain, sourceId, target]);
  React.useEffect(() => () => setVoiceDetailSource(domain, sourceId, null), [domain, sourceId]);
}
