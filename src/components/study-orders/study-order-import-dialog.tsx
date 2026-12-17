'use client';

import * as React from 'react';
import {
    ArrowLeftRight,
    Camera,
    FileText,
    FolderOpen,
    ImagePlus,
    Loader2,
    PenLine,
    RefreshCw,
    ScanText,
    X,
} from 'lucide-react';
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
import { FileViewerDialog } from '@/components/ui/image-viewer';

import { OrderWebcamDialog } from './order-webcam-dialog';
import { filesOf, useDragCounter } from './order-file-drop';

import { useCameraSupport } from '@/hooks/use-camera-support';
import { orderImageAccept, prepareOrderImage, type OrderImageError } from '@/lib/order-image-prepare';
import { cn } from '@/lib/utils';
import { STUDY_ORDER_IMAGE_LIMITS } from '@/services/study-orders';
import type { StudyOrderImageSide } from '@/lib/types';

/**
 * "Nueva orden": lo primero son las fotos de la orden en papel, el frente (obligatorio) y el dorso (si
 * tiene). Al continuar se abre enseguida el formulario con ellas, que las lee en segundo plano
 * mientras se completa el resto; "Crear manualmente" lo abre vacío. Acá no se lee ni se guarda nada.
 *
 * Formas de cargar cada cara: hacer clic (o Enter) y elegir el archivo, arrastrarlo al recuadro,
 * arrastrar las dos caras juntas a cualquier parte del diálogo (la primera es el frente), pegar una
 * imagen con Ctrl+V y "Sacar foto": en el teléfono, la cámara trasera nativa; en la computadora, la
 * webcam o la cámara de documentos (`OrderWebcamDialog`), si hay una conectada. Antes de mostrarla,
 * cada foto pasa por `prepareOrderImage`: HEIC a JPEG, achicada y derecha (orientación EXIF).
 */

/** Valor inicial de `accept` (igual en servidor y cliente); al abrir el selector se ajusta (HEIC). */
const ACCEPT = STUDY_ORDER_IMAGE_LIMITS.mimeTypes.join(',');
const SIDES: readonly StudyOrderImageSide[] = ['front', 'back'];
const otherSide = (side: StudyOrderImageSide): StudyOrderImageSide => (side === 'front' ? 'back' : 'front');

/** Clase para lo que solo tiene sentido con mouse (arrastrar, pegar). */
const POINTER_ONLY = '[@media(pointer:coarse)]:hidden';

interface SelectedFile {
    file: File;
    /** Object URL para la miniatura y el visor (también de los PDF). */
    url: string;
}

/** Las fotos con las que se abre el formulario. */
export interface StudyOrderPhotos {
    front: File;
    back: File | null;
}

export interface StudyOrderImportDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Abre el formulario con las fotos, que se leen en segundo plano. */
    onContinue: (photos: StudyOrderPhotos) => void;
    /** Abre el formulario vacío. */
    onManual: () => void;
}

function formatSize(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const toSelected = (file: File): SelectedFile => ({ file, url: URL.createObjectURL(file) });
const release = (f: SelectedFile | null | undefined) => {
    if (f) URL.revokeObjectURL(f.url);
};

interface SideSlotProps {
    side: StudyOrderImageSide;
    value: SelectedFile | null;
    preparing: boolean;
    required: boolean;
    /** Se está arrastrando sobre el diálogo (no sobre este recuadro): los vacíos se marcan. */
    highlight: boolean;
    describedBy: string;
    onFiles: (files: File[]) => void;
    onRemove: () => void;
    onView: () => void;
    /** El elemento que recibe el foco: el recuadro vacío o la miniatura. */
    focusRef: (el: HTMLElement | null) => void;
}

/** Recuadro de un lado: elegir, arrastrar o fotografiar el archivo, verlo, cambiarlo y quitarlo. */
function SideSlot({
    side, value, preparing, required, highlight, describedBy, onFiles, onRemove, onView, focusRef,
}: SideSlotProps) {
    const t = useTranslations('StudyOrdersPage.importDialog');
    const fileRef = React.useRef<HTMLInputElement>(null);
    const cameraRef = React.useRef<HTMLInputElement>(null);
    const [webcamOpen, setWebcamOpen] = React.useState(false);
    const { touch, webcam } = useCameraSupport();
    const hasCamera = touch || webcam;
    const { active, handlers } = useDragCounter(onFiles, preparing);
    const label = t(`sides.${side}`);

    const openFile = () => {
        const input = fileRef.current;
        if (preparing || !input) return;
        input.accept = orderImageAccept(STUDY_ORDER_IMAGE_LIMITS);
        input.click();
    };
    // Teléfono: la cámara nativa (mejor foto que la de un video). Computadora: la webcam.
    const openCamera = () => {
        if (preparing) return;
        if (touch) cameraRef.current?.click();
        else if (webcam) setWebcamOpen(true);
    };
    const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = '';
        if (files.length > 0) onFiles(files);
    };

    const inputs = (
        <>
            <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" tabIndex={-1} aria-hidden="true" onChange={onInput} />
            {/* La cámara trasera del teléfono, sin pasar por la galería. */}
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" tabIndex={-1} aria-hidden="true" onChange={onInput} />
            {webcam && !touch && (
                <OrderWebcamDialog open={webcamOpen} onOpenChange={setWebcamOpen} label={label} onCapture={(file) => onFiles([file])} />
            )}
        </>
    );

    const cameraButton = hasCamera ? (
        <Button type="button" variant="outline" size="sm" className="h-8 px-2 text-xs" disabled={preparing} onClick={openCamera} aria-label={t('takePhotoSide', { side: label })}>
            <Camera className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('takePhoto')}
        </Button>
    ) : null;

    const title = (
        <span className="text-sm font-medium">
            {label}
            {required ? (
                <>
                    <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>
                    <span className="sr-only"> {t('required')}</span>
                </>
            ) : (
                <span className="ml-1 font-normal text-muted-foreground">{t('optional')}</span>
            )}
        </span>
    );

    if (preparing) {
        return (
            <div className="flex h-full min-h-[9.5rem] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/40 px-3 py-6 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
                {title}
                <p className="text-xs text-muted-foreground">{t('preparing')}</p>
            </div>
        );
    }

    if (value) {
        const isImage = value.file.type.startsWith('image/');
        return (
            <div
                {...handlers}
                className={cn(
                    'flex h-full flex-col overflow-hidden rounded-lg border transition-colors',
                    active && 'border-primary bg-primary/5 ring-2 ring-primary/30',
                )}
            >
                {/* Encabezado: qué cara es y quitarla. */}
                <div className="flex items-center justify-between gap-2 border-b bg-muted/40 py-1 pl-3 pr-1">
                    {title}
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        onClick={onRemove}
                        aria-label={t('remove', { name: label })}
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                </div>
                {/* Vista previa grande: tocarla la abre completa. */}
                <button
                    ref={focusRef}
                    type="button"
                    onClick={onView}
                    aria-label={t('view', { side: label, name: value.file.name })}
                    className="group relative block h-32 w-full bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                    {isImage ? (
                        // eslint-disable-next-line @next/next/no-img-element -- vista previa local (object URL)
                        <img src={value.url} alt="" className="h-full w-full object-cover transition-opacity group-hover:opacity-90" />
                    ) : (
                        <span className="flex h-full w-full items-center justify-center">
                            <FileText className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                        </span>
                    )}
                </button>
                <div className="flex flex-1 flex-col gap-2 p-2">
                    <div className="flex min-w-0 items-baseline justify-between gap-2 px-1">
                        <p className="truncate text-xs" title={value.file.name}>{value.file.name}</p>
                        <p className="shrink-0 text-xs text-muted-foreground">{formatSize(value.file.size)}</p>
                    </div>
                    <div className={cn('mt-auto grid gap-1.5', cameraButton ? 'grid-cols-2' : 'grid-cols-1')}>
                        {cameraButton}
                        <Button type="button" variant="outline" size="sm" className="h-8 px-2 text-xs" onClick={openFile} aria-label={t('replaceSide', { side: label })}>
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            {t('replace')}
                        </Button>
                    </div>
                </div>
                {inputs}
            </div>
        );
    }

    return (
        <div className="flex h-full flex-col gap-2">
            <button
                ref={focusRef}
                type="button"
                {...handlers}
                onClick={openFile}
                aria-describedby={describedBy}
                className={cn(
                    'flex min-h-[9.5rem] w-full flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-3 py-6 text-center transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    'disabled:pointer-events-none disabled:opacity-60',
                    active
                        ? 'border-primary bg-primary/10'
                        : highlight
                            ? 'border-primary/60 bg-primary/5'
                            : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-accent/40',
                )}
            >
                <ImagePlus className={cn('h-6 w-6', active ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
                {title}
                <span className="text-xs text-muted-foreground" aria-hidden={active || undefined}>
                    {active ? t('dropActive', { side: label }) : (
                        <>
                            <span className={POINTER_ONLY}>{t('dropzone')}</span>
                            <span className="hidden [@media(pointer:coarse)]:inline">{t('dropzoneTouch')}</span>
                        </>
                    )}
                </span>
            </button>
            {/* En el teléfono, dos botones grandes: la cámara directo o un archivo/la galería. En la
                computadora con webcam, uno solo: el recuadro ya sirve para elegir o arrastrar. */}
            {touch ? (
                <div className="grid grid-cols-2 gap-1.5">
                    <Button type="button" variant="default" size="sm" className="h-10" onClick={openCamera} aria-label={t('takePhotoSide', { side: label })}>
                        <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {t('takePhoto')}
                    </Button>
                    <Button type="button" variant="outline" size="sm" className="h-10" onClick={openFile} aria-label={t('chooseFileSide', { side: label })}>
                        <FolderOpen className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {t('chooseFile')}
                    </Button>
                </div>
            ) : webcam ? (
                <Button type="button" variant="outline" size="sm" className="h-9 w-full" onClick={openCamera} aria-label={t('takePhotoSide', { side: label })}>
                    <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {t('takePhotoWebcam')}
                </Button>
            ) : null}
            {inputs}
        </div>
    );
}

export function StudyOrderImportDialog({ open, onOpenChange, onContinue, onManual }: StudyOrderImportDialogProps) {
    const t = useTranslations('StudyOrdersPage.importDialog');
    const hintId = React.useId();
    const errorId = React.useId();

    const [files, setFiles] = React.useState<Partial<Record<StudyOrderImageSide, SelectedFile>>>({});
    const [preparing, setPreparing] = React.useState<Partial<Record<StudyOrderImageSide, boolean>>>({});
    const [fileErrors, setFileErrors] = React.useState<string[]>([]);
    const [announcement, setAnnouncement] = React.useState('');
    const [viewing, setViewing] = React.useState<StudyOrderImageSide | null>(null);
    const submitRef = React.useRef<HTMLButtonElement>(null);

    // Las vistas previas son object URLs: se liberan al reemplazarlas, quitarlas o cerrar.
    const filesRef = React.useRef(files);
    React.useEffect(() => {
        filesRef.current = files;
    }, [files]);
    React.useEffect(() => () => {
        SIDES.forEach((side) => release(filesRef.current[side]));
    }, []);

    // Cada carga tiene su número: si se cierra el diálogo o se vuelve a cargar la misma cara mientras
    // se prepara una foto, el resultado viejo no pisa lo nuevo.
    const generationRef = React.useRef<Record<StudyOrderImageSide, number>>({ front: 0, back: 0 });

    // El foco va adonde sigue el trabajo después de cargar o quitar una cara. Se aplica después del
    // render, porque el recuadro cambia de elemento (vacío ↔ miniatura).
    const slotRefs = React.useRef<Partial<Record<StudyOrderImageSide, HTMLElement | null>>>({});
    const [focusTarget, setFocusTarget] = React.useState<StudyOrderImageSide | 'submit' | null>(null);
    React.useEffect(() => {
        if (!focusTarget) return;
        const el = focusTarget === 'submit' ? submitRef.current : slotRefs.current[focusTarget];
        el?.focus();
        setFocusTarget(null);
    }, [focusTarget, files, preparing]);

    const reset = React.useCallback(() => {
        SIDES.forEach((side) => {
            release(filesRef.current[side]);
            generationRef.current[side] += 1;
        });
        setFiles({});
        setPreparing({});
        setFileErrors([]);
        setAnnouncement('');
        setViewing(null);
    }, []);

    const errorText = React.useCallback((error: OrderImageError, name: string) => {
        switch (error) {
            case 'size': return t('errors.size', { name });
            case 'heic': return t('errors.heic', { name });
            case 'empty': return t('errors.empty', { name });
            default: return t('errors.format', { name });
        }
    }, [t]);

    /**
     * Prepara un archivo y lo deja en su cara. `stale`: mientras se preparaba, la cara se volvió a
     * cargar, se quitó o se cerró el diálogo, y este resultado ya no cuenta.
     */
    const loadSide = React.useCallback(async (
        side: StudyOrderImageSide,
        file: File,
    ): Promise<{ side: StudyOrderImageSide; ok: boolean; stale: boolean; error: string | null }> => {
        const generation = ++generationRef.current[side];
        setPreparing((prev) => ({ ...prev, [side]: true }));
        const result = await prepareOrderImage(file, STUDY_ORDER_IMAGE_LIMITS);
        if (generationRef.current[side] !== generation) return { side, ok: false, stale: true, error: null };
        setPreparing((prev) => ({ ...prev, [side]: false }));
        if (!result.ok) return { side, ok: false, stale: false, error: errorText(result.error, file.name) };
        const selected = toSelected(result.file);
        filesRef.current = { ...filesRef.current, [side]: selected };
        setFiles((prev) => {
            release(prev[side]);
            return { ...prev, [side]: selected };
        });
        return { side, ok: true, stale: false, error: null };
    }, [errorText]);

    /**
     * Reparte los archivos entre las caras. Uno solo va a la cara indicada (o a la primera vacía);
     * dos o más, al frente y al dorso en ese orden. Lo que sobra se informa.
     */
    const placeFiles = React.useCallback(async (incoming: File[], target?: StudyOrderImageSide) => {
        if (incoming.length === 0) return;
        setFileErrors([]);
        const current = filesRef.current;
        const assignments: Array<[StudyOrderImageSide, File]> = [];
        if (incoming.length === 1) {
            const side = target ?? SIDES.find((s) => !current[s]) ?? 'front';
            assignments.push([side, incoming[0]]);
        } else if (target) {
            assignments.push([target, incoming[0]], [otherSide(target), incoming[1]]);
        } else {
            assignments.push(['front', incoming[0]], ['back', incoming[1]]);
        }
        const extra = incoming.length - assignments.length;

        const results = await Promise.all(assignments.map(([side, file]) => loadSide(side, file)));
        if (results.every((r) => r.stale)) return;
        const errors = results.map((r) => r.error).filter((e): e is string => Boolean(e));
        if (extra > 0) errors.push(t('errors.tooMany', { count: extra }));
        setFileErrors(errors);

        const added = results.filter((r) => r.ok).map((r) => t(`sides.${r.side}`));
        if (added.length > 0) setAnnouncement(t('announce.added', { sides: added.join(', ') }));
        // Sigue lo que falta: el frente si quedó vacío; si no, continuar. Con un error, el foco
        // queda en la cara que falló para volver a intentar.
        const failed = results.find((r) => r.error);
        setFocusTarget(failed ? failed.side : !filesRef.current.front ? 'front' : 'submit');
    }, [loadSide, t]);

    const remove = (side: StudyOrderImageSide) => {
        generationRef.current[side] += 1;
        setFileErrors([]);
        setFiles((prev) => {
            release(prev[side]);
            const { [side]: _removed, ...rest } = prev;
            return rest;
        });
        setAnnouncement(t('announce.removed', { side: t(`sides.${side}`) }));
        setFocusTarget(side);
    };

    const swap = () => {
        setFiles((prev) => ({
            ...(prev.back ? { front: prev.back } : {}),
            ...(prev.front ? { back: prev.front } : {}),
        }));
        setAnnouncement(t('announce.swapped'));
    };

    const isPreparing = SIDES.some((side) => preparing[side]);

    const handleOpenChange = (next: boolean) => {
        if (!next) reset();
        onOpenChange(next);
    };

    const continueWithPhotos = () => {
        const front = files.front?.file;
        if (!front || isPreparing) return;
        onContinue({ front, back: files.back?.file ?? null });
        handleOpenChange(false);
    };
    const createManually = () => {
        onManual();
        handleOpenChange(false);
    };

    // Arrastrar a cualquier parte del diálogo: con dos archivos, frente y dorso de una vez.
    const dialogDrag = useDragCounter((dropped) => void placeFiles(dropped), isPreparing);

    // Pegar (Ctrl+V) una imagen copiada: una captura, un escaneo o una foto del portapapeles.
    const onPaste = (e: React.ClipboardEvent) => {
        if (isPreparing) return;
        const pasted = filesOf(e.clipboardData);
        if (pasted.length === 0) return;
        e.preventDefault();
        void placeFiles(pasted);
    };

    const viewed = viewing ? files[viewing] : null;
    const hasErrors = fileErrors.length > 0;

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-lg" onPaste={onPaste}>
                <DialogHeader>
                    <DialogTitle>{t('title')}</DialogTitle>
                    <DialogDescription>{t('description')}</DialogDescription>
                </DialogHeader>

                <DialogBody className="px-6 py-4" {...dialogDrag.handlers}>
                    <div className="space-y-3">
                        <div className="relative grid gap-4 sm:grid-cols-2">
                            {SIDES.map((side) => (
                                <SideSlot
                                    key={side}
                                    side={side}
                                    value={files[side] ?? null}
                                    preparing={Boolean(preparing[side])}
                                    required={side === 'front'}
                                    highlight={dialogDrag.active}
                                    describedBy={hasErrors ? `${hintId} ${errorId}` : hintId}
                                    onFiles={(dropped) => void placeFiles(dropped, side)}
                                    onRemove={() => remove(side)}
                                    onView={() => setViewing(side)}
                                    focusRef={(el) => { slotRefs.current[side] = el; }}
                                />
                            ))}
                            {/* Entre las dos caras: intercambiarlas (en el teléfono quedan una arriba de la otra). */}
                            {files.front && files.back && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="absolute left-1/2 top-1/2 z-10 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-background shadow-sm"
                                    onClick={swap}
                                    disabled={isPreparing}
                                    aria-label={t('swap')}
                                    title={t('swap')}
                                >
                                    <ArrowLeftRight className="h-4 w-4 rotate-90 sm:rotate-0" aria-hidden="true" />
                                </Button>
                            )}
                        </div>
                        <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
                            {t('hint')}
                            <span className={cn('ml-1', POINTER_ONLY)}>{t('hintDesktop')}</span>
                        </p>
                        {hasErrors && (
                            <div id={errorId} className="space-y-1 text-sm text-destructive" role="alert">
                                {fileErrors.map((error) => <p key={error}>{error}</p>)}
                            </div>
                        )}
                    </div>

                {/* Lo que pasó al cargar o quitar una cara, para lectores de pantalla. */}
                <p className="sr-only" aria-live="polite" aria-atomic="true">{hasErrors ? '' : announcement}</p>
                </DialogBody>

                <DialogFooter className="flex-wrap [&>button]:grow sm:[&>button]:grow-0">
                    <Button
                        variant="outline"
                        onClick={createManually}
                        data-help-id="study-orders.btn.create-manually"
                    >
                        <PenLine className="mr-2 h-4 w-4" aria-hidden="true" />
                        {t('manual')}
                    </Button>
                    <Button
                        ref={submitRef}
                        onClick={continueWithPhotos}
                        disabled={!files.front || isPreparing}
                        data-help-id="study-orders.btn.continue-with-photos"
                    >
                        <ScanText className="mr-2 h-4 w-4" aria-hidden="true" />
                        {t('submit')}
                    </Button>
                </DialogFooter>

                {/* Ver la foto en grande antes de continuar: en el teléfono es la forma de saber si salió nítida. */}
                <FileViewerDialog
                    open={Boolean(viewed)}
                    onClose={() => setViewing(null)}
                    name={viewed?.file.name}
                    url={viewed?.url ?? null}
                    mimeType={viewed?.file.type}
                />
            </DialogContent>
        </Dialog>
    );
}

export default StudyOrderImportDialog;
