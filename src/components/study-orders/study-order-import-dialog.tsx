'use client';

import * as React from 'react';
import { AlertTriangle, FileText, ImagePlus, Loader2, ScanText, X } from 'lucide-react';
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

import { useAsyncAction } from '@/hooks/use-async-action';
import { getErrorMessage } from '@/lib/error-utils';
import { cn } from '@/lib/utils';
import { isTimeoutError } from '@/services/api';
import { readStudyOrderPhotos, STUDY_ORDER_IMAGE_LIMITS } from '@/services/study-orders';
import type { StudyOrderImageSide, StudyOrderRead } from '@/lib/types';

/**
 * Importar una orden en papel: se sube el frente (obligatorio) y el dorso (si tiene) y se leen para
 * no tener que tipear todo. NO se guarda nada: apenas termina la lectura se cierra y se abre el
 * formulario de una orden nueva con los datos leídos (el resumen de la lectura va arriba del
 * formulario) y las fotos como frente y dorso; quien carga decide si la guarda. Cancelar mientras
 * lee descarta la lectura.
 */

const ACCEPT = STUDY_ORDER_IMAGE_LIMITS.mimeTypes.join(',');
const SIDES: readonly StudyOrderImageSide[] = ['front', 'back'];

type Phase = 'select' | 'reading' | 'failed';

interface SelectedFile {
    file: File;
    previewUrl: string | null;
}

/** Lo leído y las fotos, para abrir el formulario. */
export interface StudyOrderPhotoRead {
    read: StudyOrderRead;
    front: File;
    back: File | null;
}

export interface StudyOrderImportDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** La lectura terminó: la pantalla abre el formulario de alta con lo leído. */
    onReview: (result: StudyOrderPhotoRead) => void;
}

function formatSize(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const toSelected = (file: File): SelectedFile => ({
    file,
    previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
});
const release = (f: SelectedFile | null | undefined) => {
    if (f?.previewUrl) URL.revokeObjectURL(f.previewUrl);
};

/** Recuadro de un lado: elegir o arrastrar el archivo, verlo y quitarlo. */
function SideSlot({
    side,
    value,
    required,
    disabled,
    onPick,
    onRemove,
}: {
    side: StudyOrderImageSide;
    value: SelectedFile | null;
    required: boolean;
    disabled: boolean;
    onPick: (file: File) => void;
    onRemove: () => void;
}) {
    const t = useTranslations('StudyOrdersPage.importDialog');
    const inputRef = React.useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = React.useState(false);
    const label = t(`sides.${side}`);

    if (value) {
        return (
            <div className="flex items-center gap-3 rounded-lg border p-2">
                {value.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- vista previa local (object URL)
                    <img src={value.previewUrl} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />
                ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded bg-muted">
                        <FileText className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                    </span>
                )}
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground">{label}</p>
                    <p className="truncate text-sm">{value.file.name}</p>
                    <p className="text-xs text-muted-foreground">{formatSize(value.file.size)}</p>
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    disabled={disabled}
                    onClick={onRemove}
                    aria-label={t('remove', { name: label })}
                >
                    <X className="h-4 w-4" aria-hidden="true" />
                </Button>
            </div>
        );
    }

    const open = () => { if (!disabled) inputRef.current?.click(); };
    return (
        <div
            role="button"
            tabIndex={0}
            aria-disabled={disabled}
            aria-label={t('pick', { side: label })}
            onClick={open}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
            }}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file && !disabled) onPick(file);
            }}
            className={cn(
                'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-3 py-6 text-center transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-accent/40',
                disabled && 'pointer-events-none opacity-60',
            )}
        >
            <ImagePlus className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">
                {label}
                {required
                    ? <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>
                    : <span className="ml-1 font-normal text-muted-foreground">{t('optional')}</span>}
            </p>
            <p className="text-xs text-muted-foreground">{t('dropzone')}</p>
            <input
                ref={inputRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onPick(file);
                    e.target.value = '';
                }}
            />
        </div>
    );
}

export function StudyOrderImportDialog({ open, onOpenChange, onReview }: StudyOrderImportDialogProps) {
    const t = useTranslations('StudyOrdersPage.importDialog');
    const tCommon = useTranslations('Common');

    const [files, setFiles] = React.useState<Partial<Record<StudyOrderImageSide, SelectedFile>>>({});
    const [fileError, setFileError] = React.useState<string | null>(null);
    const [readError, setReadError] = React.useState<string | null>(null);
    const [phase, setPhase] = React.useState<Phase>('select');
    const controllerRef = React.useRef<AbortController | null>(null);

    // Las vistas previas son object URLs: se liberan al reemplazarlas, quitarlas o cerrar.
    const filesRef = React.useRef(files);
    React.useEffect(() => {
        filesRef.current = files;
    }, [files]);
    React.useEffect(() => () => {
        SIDES.forEach((side) => release(filesRef.current[side]));
        controllerRef.current?.abort();
    }, []);

    const reset = React.useCallback(() => {
        controllerRef.current?.abort();
        controllerRef.current = null;
        SIDES.forEach((side) => release(filesRef.current[side]));
        setFiles({});
        setFileError(null);
        setReadError(null);
        setPhase('select');
    }, []);

    const pick = (side: StudyOrderImageSide, file: File) => {
        setFileError(null);
        if (!(STUDY_ORDER_IMAGE_LIMITS.mimeTypes as readonly string[]).includes(file.type)) {
            setFileError(t('errors.format', { name: file.name }));
            return;
        }
        if (file.size > STUDY_ORDER_IMAGE_LIMITS.maxBytes) {
            setFileError(t('errors.size', { name: file.name }));
            return;
        }
        setFiles((prev) => {
            release(prev[side]);
            return { ...prev, [side]: toSelected(file) };
        });
    };

    const remove = (side: StudyOrderImageSide) => {
        setFileError(null);
        setFiles((prev) => {
            release(prev[side]);
            const { [side]: _removed, ...rest } = prev;
            return rest;
        });
    };

    const reading = useAsyncAction(
        async () => {
            const front = files.front?.file;
            if (!front) throw new Error(t('errors.frontRequired'));
            const controller = new AbortController();
            controllerRef.current = controller;
            setReadError(null);
            setPhase('reading');
            return readStudyOrderPhotos({ front, back: files.back?.file ?? null }, controller.signal);
        },
        {
            onSuccess: (read: StudyOrderRead) => {
                controllerRef.current = null;
                const front = filesRef.current.front?.file;
                if (!front) return;
                // Directo al formulario: lo siguiente es revisar. Las fotos pasan a él (las vistas
                // previas de acá sí se liberan).
                onReview({ read, front, back: filesRef.current.back?.file ?? null });
                reset();
                onOpenChange(false);
            },
            onError: (error) => {
                controllerRef.current = null;
                setReadError(isTimeoutError(error) ? tCommon('timeoutError') : getErrorMessage(error) || t('errors.read'));
                setPhase('failed');
            },
            showErrorToast: false,
        },
    );

    /** Cancelar la lectura: no hay nada guardado, se vuelve a elegir con las mismas fotos. */
    const cancelReading = () => {
        controllerRef.current?.abort();
        controllerRef.current = null;
        setPhase('select');
    };

    const handleOpenChange = (next: boolean) => {
        if (!next) reset();
        onOpenChange(next);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{t('title')}</DialogTitle>
                    <DialogDescription>{t('description')}</DialogDescription>
                </DialogHeader>

                <DialogBody className="px-6 py-4">
                {phase === 'select' && (
                    <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                            {SIDES.map((side) => (
                                <SideSlot
                                    key={side}
                                    side={side}
                                    value={files[side] ?? null}
                                    required={side === 'front'}
                                    disabled={reading.isPending}
                                    onPick={(file) => pick(side, file)}
                                    onRemove={() => remove(side)}
                                />
                            ))}
                        </div>
                        <p className="text-xs text-muted-foreground">{t('hint')}</p>
                        {fileError && <p className="text-sm text-destructive" role="alert">{fileError}</p>}
                    </div>
                )}

                {phase === 'reading' && (
                    <div className="flex flex-col items-center gap-3 py-6 text-center" role="status" aria-live="polite">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
                        <p className="text-sm font-medium">{t('reading.title')}</p>
                        <p className="max-w-sm text-xs text-muted-foreground">{t('reading.description')}</p>
                    </div>
                )}

                {phase === 'failed' && (
                    <div className="flex items-start gap-3 rounded-md border border-destructive/40 p-3" role="alert">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
                        <div className="min-w-0 space-y-1 text-sm">
                            <p>{t('failed.description')}</p>
                            {readError && <p className="break-words text-xs text-muted-foreground">{readError}</p>}
                        </div>
                    </div>
                )}
                </DialogBody>

                <DialogFooter>
                    {phase === 'select' && (
                        <>
                            <Button variant="outline" onClick={() => handleOpenChange(false)}>{t('cancel')}</Button>
                            <Button onClick={() => void reading.run()} loading={reading.isPending} disabled={!files.front}>
                                <ScanText className="mr-2 h-4 w-4" aria-hidden="true" />
                                {t('submit')}
                            </Button>
                        </>
                    )}
                    {phase === 'reading' && (
                        <Button variant="outline" onClick={cancelReading}>{t('cancelReading')}</Button>
                    )}
                    {phase === 'failed' && (
                        <>
                            <Button variant="outline" onClick={() => handleOpenChange(false)}>{t('close')}</Button>
                            <Button onClick={() => setPhase('select')}>{t('failed.retry')}</Button>
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export default StudyOrderImportDialog;
