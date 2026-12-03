'use client';

import * as React from 'react';

/**
 * Qué cámara se puede ofrecer para sacar la foto de un documento.
 *
 * - `touch`: pantalla táctil (teléfono o tableta). Ahí se usa `<input capture="environment">`,
 *   que abre la cámara nativa con la resolución completa.
 * - `webcam`: el navegador da acceso a cámaras (`getUserMedia`, solo en HTTPS o localhost) y hay al
 *   menos una conectada. En escritorio se usa con el diálogo de webcam.
 *
 * Arranca en `false` y se calcula al montar, para que el HTML del servidor y el del cliente coincidan.
 * Antes de dar permiso, `enumerateDevices` ya lista las cámaras (sin nombre): alcanza para saber si hay.
 */
export function useCameraSupport(): { touch: boolean; webcam: boolean } {
    const [touch, setTouch] = React.useState(false);
    const [webcam, setWebcam] = React.useState(false);

    React.useEffect(() => {
        const query = window.matchMedia?.('(pointer: coarse)');
        const syncTouch = () => setTouch(Boolean(query?.matches));
        syncTouch();
        query?.addEventListener?.('change', syncTouch);

        const devices = navigator.mediaDevices;
        let cancelled = false;
        const syncWebcam = async () => {
            if (!devices?.getUserMedia || !devices.enumerateDevices) {
                setWebcam(false);
                return;
            }
            try {
                const list = await devices.enumerateDevices();
                if (!cancelled) setWebcam(list.some((d) => d.kind === 'videoinput'));
            } catch {
                if (!cancelled) setWebcam(false);
            }
        };
        void syncWebcam();
        // Enchufar o desenchufar una webcam con la pantalla abierta.
        devices?.addEventListener?.('devicechange', syncWebcam);

        return () => {
            cancelled = true;
            query?.removeEventListener?.('change', syncTouch);
            devices?.removeEventListener?.('devicechange', syncWebcam);
        };
    }, []);

    return { touch, webcam };
}
