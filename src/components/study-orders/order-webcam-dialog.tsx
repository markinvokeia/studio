'use client';

import * as React from 'react';
import { Camera, Loader2, RotateCcw, RotateCw, VideoOff } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/**
 * Sacar la foto de una orden en papel con la webcam (o una cámara de documentos) de la computadora.
 * En el teléfono no se usa: ahí la cámara nativa (`capture="environment"`) saca mejores fotos.
 *
 * Captura el cuadro entero a la resolución que dé la cámara (pide hasta 4K), sin recortar ni
 * espejar: un documento espejado se lee al revés. Después de capturar se puede girar de a 90°
 * (las cámaras de documentos suelen ver la hoja acostada), repetir o usarla. La foto sale como JPEG
 * y quien la recibe la pasa por `prepareOrderImage` como cualquier otra.
 */

type CameraState = 'starting' | 'live' | 'error';
type CameraError = 'denied' | 'notFound' | 'inUse' | 'insecure' | 'generic';

interface Shot {
    /** El cuadro tal como salió de la cámara. */
    canvas: HTMLCanvasElement;
    url: string;
    rotation: 0 | 90 | 180 | 270;
}

export interface OrderWebcamDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Qué se está fotografiando, para el título ("Frente", "Dorso"). */
    label: string;
    onCapture: (file: File) => void;
}

const LAST_CAMERA_KEY = 'invokeia.orderWebcam.deviceId';

function readLastCamera(): string | null {
    try { return window.localStorage.getItem(LAST_CAMERA_KEY); } catch { return null; }
}
function writeLastCamera(id: string) {
    try { window.localStorage.setItem(LAST_CAMERA_KEY, id); } catch { /* ventana privada: no se recuerda */ }
}

function errorOf(error: unknown): CameraError {
    const name = error instanceof DOMException || error instanceof Error ? error.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'notFound';
    if (name === 'NotReadableError' || name === 'AbortError') return 'inUse';
    return 'generic';
}

/** El cuadro girado, como canvas nuevo. */
function rotated(source: HTMLCanvasElement, rotation: Shot['rotation']): HTMLCanvasElement {
    if (rotation === 0) return source;
    const canvas = document.createElement('canvas');
    const sideways = rotation === 90 || rotation === 270;
    canvas.width = sideways ? source.height : source.width;
    canvas.height = sideways ? source.width : source.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return source;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(source, -source.width / 2, -source.height / 2);
    return canvas;
}

export function OrderWebcamDialog({ open, onOpenChange, label, onCapture }: OrderWebcamDialogProps) {
    const t = useTranslations('StudyOrdersPage.webcam');
    const videoRef = React.useRef<HTMLVideoElement>(null);
    const streamRef = React.useRef<MediaStream | null>(null);
    const shutterRef = React.useRef<HTMLButtonElement>(null);
    const [state, setState] = React.useState<CameraState>('starting');
    const [error, setError] = React.useState<CameraError | null>(null);
    const [devices, setDevices] = React.useState<MediaDeviceInfo[]>([]);
    const [deviceId, setDeviceId] = React.useState<string | null>(null);
    const [shot, setShot] = React.useState<Shot | null>(null);
    const [saving, setSaving] = React.useState(false);
    // Cada arranque tiene su número: un permiso que se resuelve tarde no prende la cámara de un
    // diálogo ya cerrado o de otra cámara elegida después.
    const attemptRef = React.useRef(0);

    const stop = React.useCallback(() => {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        const video = videoRef.current;
        if (video) video.srcObject = null;
    }, []);

    const start = React.useCallback(async (wanted: string | null) => {
        const attempt = ++attemptRef.current;
        stop();
        setState('starting');
        setError(null);
        const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
        if (!media?.getUserMedia) {
            setError(window.isSecureContext === false ? 'insecure' : 'generic');
            setState('error');
            return;
        }
        const open = (id: string | null) => media.getUserMedia({
            audio: false,
            video: {
                width: { ideal: 3840 },
                height: { ideal: 2160 },
                ...(id ? { deviceId: { exact: id } } : { facingMode: { ideal: 'environment' } }),
            },
        });
        let stream: MediaStream;
        try {
            try {
                stream = await open(wanted);
            } catch (err) {
                // La cámara recordada ya no está conectada: se prueba con cualquiera.
                if (!wanted || errorOf(err) !== 'notFound') throw err;
                stream = await open(null);
            }
        } catch (err) {
            if (attempt !== attemptRef.current) return;
            setError(errorOf(err));
            setState('error');
            return;
        }
        if (attempt !== attemptRef.current) {
            stream.getTracks().forEach((track) => track.stop());
            return;
        }
        streamRef.current = stream;
        const current = stream.getVideoTracks()[0]?.getSettings().deviceId ?? wanted;
        setDeviceId(current ?? null);
        if (current) writeLastCamera(current);
        // Con el permiso dado, la lista ya trae los nombres de las cámaras.
        try {
            const list = await media.enumerateDevices();
            if (attempt === attemptRef.current) setDevices(list.filter((d) => d.kind === 'videoinput' && d.deviceId));
        } catch { /* sin lista: no se ofrece cambiar de cámara */ }
        setState('live');
    }, [stop]);

    // Abrir prende la cámara (la última que se usó, si sigue conectada); cerrar la apaga.
    React.useEffect(() => {
        if (!open) return;
        setShot(null);
        void start(readLastCamera());
        return () => {
            attemptRef.current += 1;
            stop();
        };
    }, [open, start, stop]);

    // El video se monta después de que llega el stream (y otra vez al repetir la foto).
    React.useEffect(() => {
        const video = videoRef.current;
        const stream = streamRef.current;
        if (state !== 'live' || shot || !video || !stream || video.srcObject === stream) return;
        video.srcObject = stream;
        video.play().catch(() => undefined);
        shutterRef.current?.focus();
    }, [state, shot]);

    React.useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

    const capture = () => {
        const video = videoRef.current;
        if (!video?.videoWidth) return;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d')?.drawImage(video, 0, 0);
        canvas.toBlob((blob) => {
            if (!blob) return;
            setShot({ canvas, url: URL.createObjectURL(blob), rotation: 0 });
        }, 'image/jpeg', 0.85);
    };

    const rotate = (delta: 90 | -90) => {
        setShot((prev) => {
            if (!prev) return prev;
            const rotation = (((prev.rotation + delta) % 360) + 360) % 360 as Shot['rotation'];
            const preview = rotated(prev.canvas, rotation);
            // La vista previa se rehace girada (la URL vieja la libera el efecto de arriba).
            const url = preview.toDataURL('image/jpeg', 0.7);
            return { ...prev, rotation, url };
        });
    };

    const use = () => {
        if (!shot) return;
        setSaving(true);
        rotated(shot.canvas, shot.rotation).toBlob((blob) => {
            setSaving(false);
            if (!blob) return;
            const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
            onCapture(new File([blob], `orden-${stamp}.jpg`, { type: 'image/jpeg', lastModified: Date.now() }));
            onOpenChange(false);
        }, 'image/jpeg', 0.92);
    };

    const changeCamera = (id: string) => {
        setShot(null);
        void start(id);
    };

    const cameraName = (device: MediaDeviceInfo, index: number) => device.label || t('cameraN', { n: index + 1 });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{t('title', { side: label })}</DialogTitle>
                    <DialogDescription>{t('hint')}</DialogDescription>
                </DialogHeader>
                <DialogBody className="space-y-3 px-6 py-3">
                    {devices.length > 1 && !shot && (
                        <Select value={deviceId ?? undefined} onValueChange={changeCamera} disabled={state === 'starting'}>
                            <SelectTrigger className="w-full sm:w-72" aria-label={t('chooseCamera')}>
                                <SelectValue placeholder={t('chooseCamera')} />
                            </SelectTrigger>
                            <SelectContent>
                                {devices.map((device, index) => (
                                    <SelectItem key={device.deviceId} value={device.deviceId}>{cameraName(device, index)}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                    <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg bg-black">
                        {shot ? (
                            // eslint-disable-next-line @next/next/no-img-element -- vista previa local
                            <img src={shot.url} alt={t('preview', { side: label })} className="max-h-full max-w-full object-contain" />
                        ) : (
                            <>
                                <video
                                    ref={videoRef}
                                    playsInline
                                    autoPlay
                                    muted
                                    aria-label={t('live')}
                                    className={state === 'live' ? 'h-full w-full object-contain' : 'hidden'}
                                />
                                {state !== 'live' && (
                                    <div className="flex flex-col items-center gap-2 p-6 text-center text-sm text-white/90" role={state === 'error' ? 'alert' : 'status'}>
                                        {state === 'starting' ? (
                                            <>
                                                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                                                {t('starting')}
                                            </>
                                        ) : (
                                            <>
                                                <VideoOff className="h-6 w-6" aria-hidden="true" />
                                                <b>{t(`errors.${error ?? 'generic'}.title`)}</b>
                                                <span className="max-w-md text-white/75">{t(`errors.${error ?? 'generic'}.hint`)}</span>
                                            </>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </DialogBody>
                <DialogFooter className="flex-wrap gap-2">
                    {shot ? (
                        <>
                            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => rotate(-90)} aria-label={t('rotateLeft')} title={t('rotateLeft')}>
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => rotate(90)} aria-label={t('rotateRight')} title={t('rotateRight')}>
                                <RotateCw className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <div className="flex-1" />
                            <Button type="button" variant="outline" onClick={() => setShot(null)} disabled={saving}>{t('retake')}</Button>
                            <Button type="button" onClick={use} loading={saving}>{t('use')}</Button>
                        </>
                    ) : state === 'error' ? (
                        <>
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t('close')}</Button>
                            {error !== 'insecure' && <Button type="button" onClick={() => void start(deviceId)}>{t('retry')}</Button>}
                        </>
                    ) : (
                        <>
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t('close')}</Button>
                            <Button ref={shutterRef} type="button" onClick={capture} disabled={state !== 'live'}>
                                <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" />
                                {t('capture')}
                            </Button>
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export default OrderWebcamDialog;
