'use client';

import * as React from 'react';

import { getErrorMessage } from '@/lib/error-utils';
import { isTimeoutError } from '@/services/api';
import { readStudyOrderPhotos } from '@/services/study-orders';
import type { StudyOrderRead } from '@/lib/types';

/** Lo leído y las fotos de las que salió. */
export interface OrderPhotoReadResult {
    read: StudyOrderRead;
    front: File;
    back: File | null;
}

type Status = 'idle' | 'reading' | 'failed';

interface ReadState {
    status: Status;
    result: OrderPhotoReadResult | null;
    /** `null` con `failed` = sin detalle del servidor. */
    error: string | null;
    timedOut: boolean;
}

const IDLE: ReadState = { status: 'idle', result: null, error: null, timedOut: false };

/** El frente y el dorso se preparan por separado: se espera un momento para leerlos juntos. */
const SETTLE_MS = 700;

/**
 * Lee en segundo plano las fotos de una orden en papel mientras se completa el formulario. Arranca
 * sola en cuanto hay frente; si una foto cambia, la lectura en curso se descarta y se vuelven a leer
 * las dos caras. No guarda nada.
 */
export function useOrderPhotoRead({ enabled, front, back }: { enabled: boolean; front: File | null; back: File | null }) {
    const [state, setState] = React.useState<ReadState>(IDLE);
    const [attempt, setAttempt] = React.useState(0);
    const stopRef = React.useRef<(() => void) | null>(null);

    React.useEffect(() => {
        if (!enabled || !front) {
            setState(IDLE);
            return;
        }
        const controller = new AbortController();
        setState({ ...IDLE, status: 'reading' });
        const timer = window.setTimeout(async () => {
            try {
                const read = await readStudyOrderPhotos({ front, back }, controller.signal);
                if (!controller.signal.aborted) setState({ ...IDLE, result: { read, front, back } });
            } catch (error) {
                if (controller.signal.aborted) return;
                const timedOut = isTimeoutError(error);
                setState({ status: 'failed', result: null, error: timedOut ? null : getErrorMessage(error) || null, timedOut });
            }
        }, SETTLE_MS);
        const stop = () => {
            window.clearTimeout(timer);
            controller.abort();
        };
        stopRef.current = stop;
        return stop;
    }, [enabled, front, back, attempt]);

    const retry = React.useCallback(() => setAttempt((n) => n + 1), []);
    /** Deja de leer estas fotos: el formulario se completa a mano. */
    const cancel = React.useCallback(() => {
        stopRef.current?.();
        setState(IDLE);
    }, []);

    return { ...state, isReading: state.status === 'reading', retry, cancel };
}
