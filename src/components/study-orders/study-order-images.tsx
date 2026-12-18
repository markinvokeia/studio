'use client';

import * as React from 'react';
import { ArrowLeftRight, Camera, FileText, FolderOpen, ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FileViewerDialog, getFileViewerKind } from '@/components/ui/image-viewer';
import { Label } from '@/components/ui/label';

import { Thumbnail, useOrderFiles, type OrderFile } from './order-file-gallery';
import { filesOf, useDragCounter } from './order-file-drop';
import { OrderWebcamDialog } from './order-webcam-dialog';

import { useCameraSupport } from '@/hooks/use-camera-support';

import { orderImageAccept, prepareOrderImage, type OrderImageError } from '@/lib/order-image-prepare';
import { cn } from '@/lib/utils';
import type { StudyOrderImage, StudyOrderImageSide } from '@/lib/types';
import { isAbortError } from '@/services/api';
import { STUDY_ORDER_IMAGE_LIMITS, studyOrderImageLoader } from '@/services/study-orders';

/**
 * Frente y dorso de una orden cargada a mano: los recuadros del formulario y las miniaturas del
 * detalle. Los archivos se piden con la sesión del usuario a n8n; el navegador nunca habla con Drive.
 */

export const STUDY_ORDER_IMAGE_SIDES: readonly StudyOrderImageSide[] = ['front', 'back'];

/** Lo que se eligió para un lado y todavía no se guardó. Sin entrada = queda como está. */
export type PendingOrderImages = Partial<Record<StudyOrderImageSide, File | 'remove'>>;

/** Valor inicial de `accept` (igual en servidor y cliente); al abrir el selector se ajusta (HEIC). */
const ACCEPT = STUDY_ORDER_IMAGE_LIMITS.mimeTypes.join(',');

/** Miniaturas de las imágenes guardadas y visor compartido. */
function useImageViewer(orderId: string, images: StudyOrderImage[]) {
    const files = React.useMemo<OrderFile[]>(
        () => images.map((image) => ({ id: image.id, name: image.file_name, mimeType: image.mime_type })),
        [images],
    );
    const loadFile = React.useMemo(() => studyOrderImageLoader(orderId), [orderId]);
    const { urls, failed, load } = useOrderFiles(files, loadFile);

    const [current, setCurrent] = React.useState<OrderFile | null>(null);
    const [open, setOpen] = React.useState(false);
    const [status, setStatus] = React.useState<'idle' | 'loading' | 'error'>('idle');
    const requestRef = React.useRef<AbortController | null>(null);
    React.useEffect(() => () => requestRef.current?.abort(), []);

    const view = React.useCallback(async (file: OrderFile) => {
        requestRef.current?.abort();
        const controller = new AbortController();
        requestRef.current = controller;
        setCurrent(file);
        setOpen(true);
        setStatus('loading');
        try {
            await load(file, controller.signal);
            if (!controller.signal.aborted) setStatus('idle');
        } catch (error) {
            if (!isAbortError(error) && !controller.signal.aborted) setStatus('error');
        }
    }, [load]);

    const t = useTranslations('FileViewer');
    const viewer = (
        <FileViewerDialog
            open={open && !!current}
            onClose={() => { requestRef.current?.abort(); setOpen(false); }}
            name={current?.name}
            mimeType={current?.mimeType}
            url={current ? urls[current.id] ?? null : null}
            isLoading={status === 'loading'}
            error={status === 'error' ? t('loadError') : null}
            onRetry={current ? () => void view(current) : undefined}
        />
    );

    return { files, urls, failed, view, viewer };
}

/** Miniatura de un archivo: la imagen, o un ícono si es PDF. */
function Preview({ file, url, failed }: { file: OrderFile; url?: string; failed: boolean }) {
    if (getFileViewerKind(file.name, file.mimeType) === 'image') {
        return <Thumbnail url={url} name={file.name} failed={failed} />;
    }
    return (
        <span className="grid h-full w-full place-items-center">
            <FileText className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        </span>
    );
}

export interface StudyOrderImagesProps {
    orderId: string;
    images: StudyOrderImage[];
    /** Se marcó que la orden no tiene dorso: se dice, para que no parezca que falta. */
    hasNoBack?: boolean;
}

/** Detalle: las imágenes de la orden, con su lado y vista ampliada. */
export function StudyOrderImages({ orderId, images, hasNoBack }: StudyOrderImagesProps) {
    const t = useTranslations('StudyOrdersPage.images');
    const { files, urls, failed, view, viewer } = useImageViewer(orderId, images);
    const showNoBack = !!hasNoBack && !images.some((image) => image.side === 'back');
    if (images.length === 0 && !showNoBack) return null;

    return (
        <section className="rounded-lg border p-3">
            <h4 className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">{t('title')}</h4>
            {/* Al costado de los estudios (panel ancho) van una debajo de la otra. */}
            <div className="grid max-w-md grid-cols-2 gap-3 [@container(min-width:720px)]:grid-cols-1">
                {images.map((image, index) => {
                    const file = files[index];
                    const label = t(image.side);
                    return (
                        <figure key={image.id} className="space-y-1">
                            <button
                                type="button"
                                onClick={() => void view(file)}
                                aria-label={t('view', { side: label })}
                                title={t('view', { side: label })}
                                className="block aspect-[4/3] w-full overflow-hidden rounded-md border bg-muted transition-opacity hover:opacity-80"
                            >
                                <Preview file={file} url={urls[file.id]} failed={failed.has(file.id)} />
                            </button>
                            <figcaption className="text-xs text-muted-foreground">{label}</figcaption>
                        </figure>
                    );
                })}
            </div>
            {showNoBack && (
                <p className={cn('text-sm text-muted-foreground', images.length > 0 && 'mt-3')}>
                    {t('back')}: {t('noBack')}
                </p>
            )}
            {viewer}
        </section>
    );
}

export interface StudyOrderImageFieldsProps {
    /** Vacío = orden sin guardar: todavía no hay imágenes guardadas. */
    orderId: string;
    images: StudyOrderImage[];
    pending: PendingOrderImages;
    onChange: (side: StudyOrderImageSide, value: File | 'remove' | undefined) => void;
    /** El frente se exige al confirmar la orden (el borrador se guarda sin él). */
    frontRequired: boolean;
    /** Aviso de que falta el frente: lo pinta como los campos inválidos de los formularios. */
    frontError?: string | null;
    /** La orden no tiene dorso (o ya está en el archivo del frente): con la marca no se exige la imagen. */
    noBack: boolean;
    onNoBackChange: (value: boolean) => void;
    backError?: string | null;
    disabled?: boolean;
    /**
     * Mostrar una cara en el visor de quien contiene el formulario (al lado), en vez de abrirla en
     * una ventana. Sin esto, tocar la miniatura la abre en grande como siempre.
     */
    onViewSide?: (side: StudyOrderImageSide) => void;
    /** Recuadros bajos: con el visor a la vista son solo el listado de lo cargado. */
    compact?: boolean;
}

const otherSide = (side: StudyOrderImageSide): StudyOrderImageSide => (side === 'front' ? 'back' : 'front');

/** Clase para lo que solo tiene sentido con mouse (arrastrar, pegar). */
const POINTER_ONLY = '[@media(pointer:coarse)]:hidden';

/**
 * Formulario: un recuadro por lado para adjuntar, reemplazar o quitar. Se guarda con la orden.
 * Como en "Nueva orden": se pueden elegir, arrastrar o pegar las dos caras juntas (la primera es
 * el frente), sacar la foto con la cámara del teléfono o la webcam, e intercambiar las caras.
 */
export function StudyOrderImageFields({ orderId, images, pending, onChange, frontRequired, frontError, noBack, onNoBackChange, backError, disabled, onViewSide, compact = false }: StudyOrderImageFieldsProps) {
    const t = useTranslations('StudyOrdersPage.images');
    const tImport = useTranslations('StudyOrdersPage.importDialog');
    const { files, urls, failed, view, viewer } = useImageViewer(orderId, images);

    const noBackId = React.useId();
    const [preparing, setPreparing] = React.useState<Partial<Record<StudyOrderImageSide, boolean>>>({});
    const [errors, setErrors] = React.useState<Partial<Record<StudyOrderImageSide, string>>>({});
    const [extraError, setExtraError] = React.useState<string | null>(null);
    // Cada carga tiene su número: si se vuelve a cargar o se quita la misma cara mientras se prepara
    // una foto, el resultado viejo no pisa lo nuevo.
    const generationRef = React.useRef<Record<StudyOrderImageSide, number>>({ front: 0, back: 0 });

    const savedIndex = (side: StudyOrderImageSide) => images.findIndex((image) => image.side === side);
    /** Qué muestra cada cara: un archivo recién elegido, la imagen guardada o nada. */
    const stateOf = (side: StudyOrderImageSide): 'file' | 'saved' | 'empty' => {
        const value = pending[side];
        if (value instanceof File) return 'file';
        return value !== 'remove' && savedIndex(side) >= 0 ? 'saved' : 'empty';
    };

    const errorText = (error: OrderImageError) =>
        error === 'heic' ? t('invalidHeic') : error === 'format' ? t('invalidType') : t('invalidSize');

    // Las fotos del celular se convierten (HEIC), se achican y se enderezan antes de guardarlas.
    const loadSide = async (side: StudyOrderImageSide, file: File) => {
        const generation = ++generationRef.current[side];
        setPreparing((prev) => ({ ...prev, [side]: true }));
        const result = await prepareOrderImage(file, STUDY_ORDER_IMAGE_LIMITS);
        if (generationRef.current[side] !== generation) return;
        setPreparing((prev) => ({ ...prev, [side]: false }));
        if (!result.ok) {
            setErrors((prev) => ({ ...prev, [side]: errorText(result.error) }));
            return;
        }
        setErrors((prev) => ({ ...prev, [side]: undefined }));
        onChange(side, result.file);
    };

    /**
     * Reparte los archivos entre las caras. Uno solo va a la cara indicada (o a la primera vacía);
     * dos o más, a esa cara y a la otra (sin cara indicada, al frente y al dorso). Lo que sobra se avisa.
     */
    const placeFiles = (incoming: File[], target?: StudyOrderImageSide) => {
        if (incoming.length === 0) return;
        const assignments: Array<[StudyOrderImageSide, File]> = [];
        if (incoming.length === 1) {
            const side = target ?? STUDY_ORDER_IMAGE_SIDES.find((s) => stateOf(s) === 'empty') ?? 'front';
            assignments.push([side, incoming[0]]);
        } else {
            const first = target ?? 'front';
            assignments.push([first, incoming[0]], [otherSide(first), incoming[1]]);
        }
        const extra = incoming.length - assignments.length;
        setExtraError(extra > 0 ? tImport('errors.tooMany', { count: extra }) : null);
        assignments.forEach(([side, file]) => void loadSide(side, file));
    };

    const clear = (side: StudyOrderImageSide) => {
        generationRef.current[side] += 1;
        setPreparing((prev) => ({ ...prev, [side]: false }));
        setErrors((prev) => ({ ...prev, [side]: undefined }));
        setExtraError(null);
        // Lo elegido se descarta (vuelve lo guardado); lo guardado se quita.
        onChange(side, pending[side] instanceof File ? undefined : 'remove');
    };

    const isPreparing = STUDY_ORDER_IMAGE_SIDES.some((side) => preparing[side]);
    const states = STUDY_ORDER_IMAGE_SIDES.map(stateOf);
    // Solo se intercambia lo que todavía no se guardó: las imágenes guardadas tienen su cara en el servidor.
    const canSwap = !states.includes('saved') && states.includes('file');
    const swap = () => {
        const front = pending.front instanceof File ? pending.front : null;
        const back = pending.back instanceof File ? pending.back : null;
        // Una cara que queda vacía: si tenía una imagen guardada (quitada), sigue quitada.
        const emptyValue = (side: StudyOrderImageSide) => (savedIndex(side) >= 0 ? 'remove' as const : undefined);
        onChange('front', back ?? emptyValue('front'));
        onChange('back', front ?? emptyValue('back'));
        setErrors({});
    };

    const busy = !!disabled || isPreparing;
    const areaDrag = useDragCounter((dropped) => placeFiles(dropped), busy);
    // Pegar (Ctrl+V) una imagen copiada: una captura, un escaneo o una foto del portapapeles.
    const onPaste = (e: React.ClipboardEvent) => {
        if (busy) return;
        const pasted = filesOf(e.clipboardData);
        if (pasted.length === 0) return;
        e.preventDefault();
        placeFiles(pasted);
    };

    return (
        <div className="space-y-2 [container-type:inline-size]" {...areaDrag.handlers} onPaste={onPaste}>
            <p className="text-sm font-semibold">{t('title')}</p>
            <div className="relative grid gap-x-5 gap-y-4 [@container_(min-width:30rem)]:grid-cols-2">
                {STUDY_ORDER_IMAGE_SIDES.map((side) => {
                    const index = savedIndex(side);
                    return (
                        <div key={side} className="space-y-2" data-missing-field={`${side}Required`}>
                        <ImageField
                            side={side}
                            required={side === 'front' ? frontRequired : !noBack}
                            missingError={side === 'front' ? frontError : backError}
                            error={errors[side] ?? null}
                            saved={index >= 0 ? files[index] : undefined}
                            savedUrl={index >= 0 ? urls[files[index].id] : undefined}
                            savedFailed={index >= 0 && failed.has(files[index].id)}
                            onView={(file) => void view(file)}
                            onShow={onViewSide ? () => onViewSide(side) : undefined}
                            compact={compact}
                            value={pending[side]}
                            preparing={!!preparing[side]}
                            highlight={areaDrag.active}
                            onFiles={(picked) => placeFiles(picked, side)}
                            onClear={() => clear(side)}
                            disabled={disabled}
                        />
                        {/* Con una imagen del dorso la marca no tiene sentido. */}
                        {side === 'back' && stateOf('back') === 'empty' && (
                            <div className="flex items-start gap-2">
                                <Checkbox
                                    id={noBackId}
                                    className="mt-0.5"
                                    checked={noBack}
                                    onCheckedChange={(checked) => onNoBackChange(checked === true)}
                                    disabled={busy}
                                    data-help-id="study-orders.field.no-back"
                                />
                                <Label htmlFor={noBackId} className="cursor-pointer text-sm font-normal leading-snug">
                                    {t('noBack')}
                                </Label>
                            </div>
                        )}
                        </div>
                    );
                })}
                {/* Entre las dos caras: intercambiarlas (en el teléfono quedan una arriba de la otra). */}
                {canSwap && (
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="absolute left-1/2 top-[7.125rem] z-10 hidden h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-background shadow-sm [@container_(min-width:30rem)]:inline-flex"
                        onClick={swap}
                        disabled={busy}
                        aria-label={tImport('swap')}
                        title={tImport('swap')}
                    >
                        <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                )}
            </div>
            {canSwap && (
                // En el teléfono las caras quedan apiladas: el botón va abajo, con texto.
                <Button type="button" variant="outline" size="sm" className="h-9 w-full [@container_(min-width:30rem)]:hidden" onClick={swap} disabled={busy}>
                    <ArrowLeftRight className="mr-1.5 h-4 w-4 rotate-90" aria-hidden="true" />
                    {tImport('swap')}
                </Button>
            )}
            <p className="text-xs text-muted-foreground">
                {t('help')}
                <span className={cn('ml-1', POINTER_ONLY)}>{tImport('hintDesktop')}</span>
            </p>
            {extraError && <p className="text-sm font-medium text-destructive" role="alert">{extraError}</p>}
            {viewer}
        </div>
    );
}

interface ImageFieldProps {
    side: StudyOrderImageSide;
    required: boolean;
    missingError?: string | null;
    error: string | null;
    saved?: OrderFile;
    savedUrl?: string;
    savedFailed: boolean;
    onView: (file: OrderFile) => void;
    /** Si está, tocar la miniatura llama a esto (el visor de al lado) en vez de abrir la ventana. */
    onShow?: () => void;
    compact?: boolean;
    value: File | 'remove' | undefined;
    preparing: boolean;
    /** Se está arrastrando sobre el bloque de imágenes (no sobre este recuadro): los vacíos se marcan. */
    highlight: boolean;
    onFiles: (files: File[]) => void;
    onClear: () => void;
    disabled?: boolean;
}

function ImageField({
    side, required, missingError, error, saved, savedUrl, savedFailed, onView, onShow, compact = false, value, preparing, highlight, onFiles, onClear, disabled,
}: ImageFieldProps) {
    const t = useTranslations('StudyOrdersPage.images');
    const tImport = useTranslations('StudyOrdersPage.importDialog');
    const inputRef = React.useRef<HTMLInputElement>(null);
    const cameraRef = React.useRef<HTMLInputElement>(null);
    const [webcamOpen, setWebcamOpen] = React.useState(false);
    const { touch, webcam } = useCameraSupport();
    const busy = !!disabled || preparing;
    const drag = useDragCounter(onFiles, busy);

    const picked = value instanceof File ? value : null;
    const [viewingPicked, setViewingPicked] = React.useState(false);
    const [pickedUrl, setPickedUrl] = React.useState<string>();
    React.useEffect(() => {
        if (!picked) {
            setPickedUrl(undefined);
            return;
        }
        const url = URL.createObjectURL(picked);
        setPickedUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [picked]);

    const openFile = () => {
        const input = inputRef.current;
        if (busy || !input) return;
        input.accept = orderImageAccept(STUDY_ORDER_IMAGE_LIMITS);
        input.click();
    };
    // Teléfono: la cámara nativa. Computadora: la webcam o la cámara de documentos.
    const openCamera = () => {
        if (busy) return;
        if (touch) cameraRef.current?.click();
        else if (webcam) setWebcamOpen(true);
    };
    const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const chosen = Array.from(e.target.files ?? []);
        e.target.value = '';
        if (chosen.length > 0) onFiles(chosen);
    };

    const label = t(side);
    const shown: OrderFile | null = picked
        ? { id: 'picked', name: picked.name, mimeType: picked.type }
        : value !== 'remove' && saved ? saved : null;
    /** Con el visor al lado la foto ya se ve en grande: acá queda una miniatura con sus botones al costado. */
    const small = compact && (!!shown || preparing);

    return (
        <div className="space-y-1.5">
            <p className={cn('text-sm', missingError && 'text-destructive')}>
                {label}
                <span className="text-muted-foreground"> ({t(required ? 'requiredToConfirm' : 'optional')})</span>
            </p>
            <div className={cn(small ? 'flex items-center gap-2' : 'space-y-1.5')}>
            <div
                {...drag.handlers}
                className={cn(
                    'relative overflow-hidden rounded-lg border bg-muted/40 transition-[height,colors]',
                    small ? 'h-14 w-20 shrink-0' : compact ? 'h-16' : 'h-44',
                    !shown && 'border-dashed',
                    missingError && 'border-destructive',
                    !shown && highlight && 'border-primary/60 bg-primary/5',
                    drag.active && 'border-primary bg-primary/10',
                )}
            >
                {preparing ? (
                    <div className="flex h-full w-full items-center justify-center" role="status">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
                        <span className="sr-only">{t('preparing')}</span>
                    </div>
                ) : shown ? (
                    picked ? (
                        // Lo recién elegido todavía no está en el servidor: se ve en grande desde el navegador.
                        <button type="button" className="block h-full w-full" onClick={() => (onShow ? onShow() : setViewingPicked(true))} aria-label={t('view', { side: label })} title={t('view', { side: label })}>
                            <Preview file={shown} url={pickedUrl} failed={false} />
                        </button>
                    ) : (
                        <button type="button" className="block h-full w-full" onClick={() => (onShow ? onShow() : onView(shown))} aria-label={t('view', { side: label })}>
                            <Preview file={shown} url={savedUrl} failed={savedFailed} />
                        </button>
                    )
                ) : (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={openFile}
                        aria-label={t('attachSide', { side: label })}
                        className={cn(
                            'flex h-full w-full items-center justify-center gap-2 px-3 text-center text-sm text-muted-foreground hover:bg-muted',
                            compact ? 'flex-row' : 'flex-col',
                        )}
                    >
                        <ImagePlus className={cn(compact ? 'h-5 w-5 shrink-0' : 'h-7 w-7', drag.active && 'text-primary')} aria-hidden="true" />
                        {drag.active ? tImport('dropActive', { side: label }) : (
                            <>
                                <span className={POINTER_ONLY}>{tImport('dropzone')}</span>
                                <span className="hidden [@media(pointer:coarse)]:inline">{tImport('dropzoneTouch')}</span>
                            </>
                        )}
                    </button>
                )}
            </div>
            <div className="flex flex-wrap gap-1.5">
                {/* Cámara: la del teléfono o, en la computadora, la webcam si hay una conectada. */}
                {(touch || webcam) && (
                    <Button type="button" variant={!shown && touch ? 'default' : 'outline'} size="sm" className="h-8 px-2.5" disabled={busy} onClick={openCamera}
                        aria-label={small ? t('takePhoto') : undefined} title={small ? t('takePhoto') : undefined}>
                        <Camera className={cn('h-4 w-4', !small && 'mr-1.5')} aria-hidden="true" />
                        {!small && t('takePhoto')}
                    </Button>
                )}
                {shown ? (
                    <Button type="button" variant="outline" size="sm" className="h-8 px-2.5" disabled={busy} onClick={openFile}
                        aria-label={small ? t('replace') : undefined} title={small ? t('replace') : undefined}>
                        <RefreshCw className={cn('h-4 w-4', !small && 'mr-1.5')} aria-hidden="true" />
                        {!small && t('replace')}
                    </Button>
                ) : touch ? (
                    // En el teléfono el recuadro no dice que se puede tocar: un botón explícito a la galería.
                    <Button type="button" variant="outline" size="sm" className="h-8 px-2.5" disabled={busy} onClick={openFile}>
                        <FolderOpen className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {tImport('chooseFile')}
                    </Button>
                ) : null}
                {/* Lo elegido se descarta (vuelve lo guardado); lo guardado se quita: el borrador puede quedar sin imagen. */}
                {(picked || shown) && (
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={busy} onClick={onClear} aria-label={`${t('remove')}: ${label}`} title={t('remove')}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                )}
            </div>
            </div>
            {(error || missingError) && <p className="text-sm font-medium text-destructive" role="alert">{error || missingError}</p>}
            {/* `multiple`: elegir frente y dorso de una vez (el primero va a esta cara). */}
            <input ref={inputRef} type="file" accept={ACCEPT} multiple className="hidden" tabIndex={-1} aria-hidden="true" data-side={side} onChange={onInput} />
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" tabIndex={-1} aria-hidden="true" onChange={onInput} />
            {webcam && !touch && (
                <OrderWebcamDialog open={webcamOpen} onOpenChange={setWebcamOpen} label={label} onCapture={(file) => onFiles([file])} />
            )}
            <FileViewerDialog
                open={viewingPicked && !!picked}
                onClose={() => setViewingPicked(false)}
                name={picked?.name}
                mimeType={picked?.type}
                url={pickedUrl ?? null}
            />
        </div>
    );
}

export default StudyOrderImages;
