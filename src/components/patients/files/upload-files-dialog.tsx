'use client';

import * as React from 'react';
import { AlertCircle, CheckCircle2, FileText, Loader2, RotateCw, Upload, Wand2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { useHelpScope } from '@/components/help/help-scope';
import { useToast } from '@/hooks/use-toast';
import { composeHelpId } from '@/lib/help/help-id';
import { cn } from '@/lib/utils';
import { usePatientFilesStore } from '@/stores/patient-files-store';
import { api, isTimeoutError, REQUEST_TIMEOUT_MS } from '@/services/api';
import { stripExtension, uploadPatientFile } from '@/services/patient-files';

import { API_ROUTES } from '@/constants/routes';
import { ALLOWED_FILE_TYPES, MAX_FILE_SIZE } from '@/constants/files';
import { formatBytes, numberedNames } from './file-utils';
import { rememberTags, TagInput, useTagCatalog } from './tag-input';
import { useFileErrorMessage } from './use-file-actions';

type RowStatus = 'pending' | 'uploading' | 'done' | 'error';

interface UploadRow {
  id: string;
  file: File;
  preview: string | null;
  name: string;
  tags: string[];
  status: RowStatus;
  error?: string;
}

interface UploadFilesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  /** Sin el flujo nuevo: se sube con el flujo de siempre, con el nombre dado como nombre del fichero */
  legacy: boolean;
  /** Archivos soltados sobre la galería */
  initialFiles?: File[];
  onUploaded?: (count: number) => void;
}

const NAME_MAX = 120;
const CONCURRENCY = 2;
const ACCEPT = 'image/*,.pdf,.doc,.docx';

let rowSeq = 0;

/** Varios archivos a la vez, cada uno con su nombre y sus etiquetas, con progreso y reintento por archivo */
export function UploadFilesDialog({ open, onOpenChange, patientId, legacy, initialFiles, onUploaded }: UploadFilesDialogProps) {
  const t = useTranslations('PatientFiles.upload');
  const helpScope = useHelpScope();
  const { toast } = useToast();
  const describeError = useFileErrorMessage();
  const load = usePatientFilesStore((s) => s.load);
  const catalog = useTagCatalog(open && !legacy);
  const [rows, setRows] = React.useState<UploadRow[]>([]);
  const [baseName, setBaseName] = React.useState('');
  const [isDragOver, setIsDragOver] = React.useState(false);
  const [isUploading, setIsUploading] = React.useState(false);
  const [rejected, setRejected] = React.useState<string[]>([]);
  const [showErrors, setShowErrors] = React.useState(false);
  const inFlight = React.useRef(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const addFiles = React.useCallback((list: FileList | File[]) => {
    const accepted: UploadRow[] = [];
    const skipped: string[] = [];
    for (const file of Array.from(list)) {
      const typeOk = ALLOWED_FILE_TYPES.includes(file.type) || file.type.startsWith('image/') || /\.(pdf|docx?|jpe?g|png|gif|webp|heic)$/i.test(file.name);
      if (!typeOk || file.size > MAX_FILE_SIZE) {
        skipped.push(file.name);
        continue;
      }
      accepted.push({
        id: `row-${++rowSeq}`,
        file,
        preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
        name: stripExtension(file.name).slice(0, NAME_MAX),
        tags: [],
        status: 'pending',
      });
    }
    setRejected(skipped);
    if (accepted.length) setRows((prev) => [...prev, ...accepted]);
  }, []);

  React.useEffect(() => {
    if (open && initialFiles?.length) addFiles(initialFiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al abrir con archivos soltados
  }, [open]);

  // Al cerrar se limpia todo (y se liberan las vistas previas)
  React.useEffect(() => {
    if (open) return;
    setRows((prev) => {
      prev.forEach((r) => r.preview && URL.revokeObjectURL(r.preview));
      return [];
    });
    setBaseName('');
    setRejected([]);
    setShowErrors(false);
  }, [open]);

  const patch = (id: string, changes: Partial<UploadRow>) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...changes } : r)));

  const applyBaseName = () => {
    const base = baseName.trim();
    if (!base) return;
    const editable = rows.filter((r) => r.status !== 'done');
    const names = numberedNames(base.slice(0, NAME_MAX - 4), editable.length);
    setRows((prev) => prev.map((r) => {
      const i = editable.findIndex((e) => e.id === r.id);
      return i >= 0 ? { ...r, name: names[i] } : r;
    }));
  };

  const pendingRows = rows.filter((r) => r.status === 'pending' || r.status === 'error');
  const invalid = pendingRows.some((r) => !r.name.trim());
  const doneCount = rows.filter((r) => r.status === 'done').length;

  const uploadOne = async (row: UploadRow) => {
    patch(row.id, { status: 'uploading', error: undefined });
    try {
      if (legacy) {
        const ext = row.file.name.match(/\.[^.]+$/)?.[0] ?? '';
        const renamed = new File([row.file], `${row.name.trim()}${ext}`, { type: row.file.type });
        const form = new FormData();
        form.append('file', renamed);
        form.append('user_id', patientId);
        await api.post(API_ROUTES.CLINIC_HISTORY.USERS_IMPORT, form, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.longRunning });
      } else {
        await uploadPatientFile(patientId, row.file, row.name, row.tags);
      }
      patch(row.id, { status: 'done' });
      return true;
    } catch (error) {
      // Tras un timeout puede haberse subido igual: no se reintenta sola, la recarga lo muestra
      patch(row.id, { status: 'error', error: isTimeoutError(error) ? t('timeout') : describeError(error) });
      return false;
    }
  };

  const startUpload = async () => {
    if (inFlight.current) return;
    setShowErrors(true);
    if (invalid || !pendingRows.length) return;
    inFlight.current = true;
    setIsUploading(true);
    const queue = [...pendingRows];
    let ok = 0;
    try {
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
        for (let row = queue.shift(); row; row = queue.shift()) {
          if (await uploadOne(row)) ok++;
        }
      }));
      if (!legacy) rememberTags(pendingRows.flatMap((r) => r.tags));
      await load(patientId, { silent: true });
      if (ok) onUploaded?.(ok);
      if (ok === pendingRows.length) {
        toast({ title: t('success', { count: ok }) });
        onOpenChange(false);
      } else {
        toast({ variant: 'destructive', title: t('partial', { ok, failed: pendingRows.length - ok }) });
      }
    } finally {
      inFlight.current = false;
      setIsUploading(false);
    }
  };

  const hasUnsaved = pendingRows.length > 0;

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && isUploading) return; onOpenChange(next); }}>
      <DialogContent maxWidth="2xl" confirmOnClose isDirty={hasUnsaved && !isUploading}>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4 px-6 py-5">
          <div
            data-help-id={composeHelpId(helpScope, 'field', 'documents-file')}
            role="button"
            tabIndex={0}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition-all hover:border-primary/50 hover:bg-accent/30',
              rows.length ? 'h-24 gap-1' : 'h-44 gap-2',
              isDragOver ? 'border-primary bg-primary/10' : 'border-muted-foreground/25',
              isUploading && 'pointer-events-none opacity-60',
            )}
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragOver(false); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); }}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
          >
            <span className={cn('grid place-items-center rounded-full bg-muted text-muted-foreground', rows.length ? 'h-8 w-8' : 'h-14 w-14')}>
              <Upload className={rows.length ? 'h-4 w-4' : 'h-7 w-7'} />
            </span>
            <p className="text-sm font-medium text-foreground">{rows.length ? t('addMore') : t('dropTitle')}</p>
            {!rows.length && <p className="text-xs text-muted-foreground">{t('dropHint')}</p>}
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ''; }}
            />
          </div>

          {rejected.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-destructive">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {t('rejected', { names: rejected.join(', ') })}
            </p>
          )}

          {rows.length > 1 && (
            <div className="flex flex-wrap items-end gap-2 rounded-lg bg-muted/40 p-3">
              <div className="min-w-[12rem] flex-1 space-y-1">
                <Label htmlFor="files-base-name" className="text-xs">{t('baseName')}</Label>
                <Input
                  id="files-base-name"
                  data-help-id={composeHelpId(helpScope, 'field', 'documents-name-all')}
                  value={baseName}
                  disabled={isUploading}
                  maxLength={NAME_MAX - 4}
                  placeholder={t('baseNamePlaceholder')}
                  onChange={(e) => setBaseName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyBaseName(); } }}
                />
              </div>
              <Button type="button" variant="secondary" size="sm" className="h-9" disabled={!baseName.trim() || isUploading} onClick={applyBaseName} data-help-id={composeHelpId(helpScope, 'btn', 'documents-name-all')}>
                <Wand2 className="mr-1.5 h-4 w-4" />
                {t('applyBaseName')}
              </Button>
            </div>
          )}

          {rows.length > 0 && (
            <ul className="space-y-2" aria-label={t('listLabel')}>
              {rows.map((row, index) => {
                const missing = showErrors && !row.name.trim() && row.status !== 'done';
                const locked = isUploading || row.status === 'done' || row.status === 'uploading';
                return (
                  <li key={row.id} className={cn('flex gap-3 rounded-xl border p-2.5 transition-colors', row.status === 'done' && 'border-emerald-500/40 bg-emerald-500/5', row.status === 'error' && 'border-destructive/50 bg-destructive/5')}>
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                      {row.preview ? (
                        // eslint-disable-next-line @next/next/no-img-element -- vista previa local
                        <img src={row.preview} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="grid h-full w-full place-items-center"><FileText className="h-6 w-6 text-muted-foreground" /></div>
                      )}
                      {row.status === 'uploading' && <div className="absolute inset-0 grid place-items-center bg-background/60"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>}
                      {row.status === 'done' && <div className="absolute inset-0 grid place-items-center bg-emerald-600/40"><CheckCircle2 className="h-6 w-6 text-white" /></div>}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Input
                          data-help-id={index === 0 ? composeHelpId(helpScope, 'field', 'documents-name') : undefined}
                          value={row.name}
                          disabled={locked}
                          maxLength={NAME_MAX}
                          aria-label={t('nameLabel', { file: row.file.name })}
                          aria-invalid={missing || undefined}
                          className={cn('h-8', missing && 'border-destructive focus-visible:ring-destructive')}
                          placeholder={t('namePlaceholder')}
                          onChange={(e) => patch(row.id, { name: e.target.value })}
                        />
                        {!locked && (
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={t('remove', { file: row.file.name })} onClick={() => {
                            if (row.preview) URL.revokeObjectURL(row.preview);
                            setRows((prev) => prev.filter((r) => r.id !== row.id));
                          }}>
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      {missing && <p className="text-xs text-destructive">{t('nameRequired')}</p>}
                      {!legacy && (
                        <TagInput
                          compact
                          data-help-id={index === 0 ? composeHelpId(helpScope, 'field', 'documents-tags') : undefined}
                          value={row.tags}
                          suggestions={catalog}
                          disabled={locked}
                          onChange={(tags) => patch(row.id, { tags })}
                        />
                      )}
                      <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                        <span className="truncate">{row.file.name}</span>
                        <span>{formatBytes(row.file.size)}</span>
                        {row.status === 'error' && <span className="font-medium text-destructive">{row.error}</span>}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </DialogBody>
        <DialogFooter className="gap-2 border-t px-6 py-4">
          {doneCount > 0 && <p className="mr-auto self-center text-xs text-muted-foreground">{t('progress', { done: doneCount, total: rows.length })}</p>}
          <Button type="button" variant="outline" disabled={isUploading} onClick={() => onOpenChange(false)}>
            {doneCount > 0 && !pendingRows.length ? t('close') : t('cancel')}
          </Button>
          <Button
            type="button"
            data-help-id={composeHelpId(helpScope, 'btn', 'documents-upload')}
            loading={isUploading}
            disabled={!pendingRows.length}
            onClick={startUpload}
            className="min-w-32"
          >
            {rows.some((r) => r.status === 'error') && !isUploading ? <RotateCw className="mr-2 h-4 w-4" /> : <Upload className="mr-2 h-4 w-4" />}
            {rows.some((r) => r.status === 'error') ? t('retry', { count: pendingRows.length }) : t('submit', { count: pendingRows.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
