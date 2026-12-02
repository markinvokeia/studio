'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { setApiErrorTranslator, type ApiErrorParams } from '@/lib/api-error-translation';

/**
 * Parámetros que llegan como código y se muestran con un texto que ya existe en otra parte de los
 * mensajes. Ej.: `{ to: 'scheduled' }` → `StudyOrdersPage.status.scheduled` ("Agendada").
 */
const PARAM_NAMESPACES: Record<string, Record<string, string>> = {
    STUDY_ORDER_TRANSITION_NOT_ALLOWED: { from: 'StudyOrdersPage.status', to: 'StudyOrdersPage.status' },
    STUDY_ORDER_TRANSITION_AUTOMATIC: { to: 'StudyOrdersPage.status' },
    STUDY_ORDER_TRANSITION_FORBIDDEN: { to: 'StudyOrdersPage.status' },
};

/**
 * Registra el traductor de errores del backend con el idioma activo (ver `api-error-translation`).
 * No pinta nada; va dentro de `NextIntlClientProvider` y fuera de `PrivateRoute`, para que también
 * traduzca en las páginas públicas.
 */
export function ApiErrorTranslatorInitializer() {
    const t = useTranslations('ApiErrors');
    const tAll = useTranslations();

    React.useEffect(() => {
        setApiErrorTranslator((code: string, params: ApiErrorParams) => {
            if (!t.has(code as never)) return null;
            const resolved: Record<string, string | number> = {};
            for (const [key, value] of Object.entries(params)) {
                if (value === null || value === undefined) continue;
                const namespace = PARAM_NAMESPACES[code]?.[key];
                const nested = namespace ? `${namespace}.${String(value)}` : null;
                resolved[key] = nested && tAll.has(nested as never)
                    ? tAll(nested as never)
                    : typeof value === 'number' ? value : String(value);
            }
            return t(code as never, resolved as never);
        });
        return () => setApiErrorTranslator(null);
    }, [t, tAll]);

    return null;
}
