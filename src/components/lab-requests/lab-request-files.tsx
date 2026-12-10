'use client';

import * as React from 'react';
import { Box, Download, FileText, Image as ImageIcon, Loader2, Paperclip, Trash2, Upload, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { LAB_FILE_ACCEPT, LAB_FILE_MAX_MB, labFileKind, labFileProblem } from '@/lib/lab-requests';
import { cn, formatUtcDateTime } from '@/lib/utils';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { deleteLabRequestFile, fetchLabRequest, fetchLabRequestFile, uploadLabRequestFile } from '@/services/lab-requests';

import type { LabRequestAttachment, LabRequestDetail } from '@/lib/types';

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function FileRow({ name, meta, children }: { name: string; meta?: string; children?: React.ReactNode }) {
  const kind = labFileKind(name);
  const Icon = kind === 'photo' ? ImageIcon : kind === 'pdf' ? FileText : kind === 'stl' ? Box : Paperclip;
  return (
    <li className="flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1.5">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm" title={name}>{name}</p>
        {meta && <p className="truncate text-[11px] text-muted-foreground">{meta}</p>}
      </div>
      <div className="flex shrink-0 items-center">{children}</div>
    </li>
  );
}

/** Zona para elegir o soltar archivos. Lo que no se puede subir se explica ahí mismo. */
function DropZone({ onFiles, disabled, helpId }: { onFiles: (files: File[]) => void; disabled?: boolean; helpId: string }) {
  const t = useTranslations('LabRequestsPage.files');
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const [problems, setProblems] = React.useState<string[]>([]);

  const pick = (list: FileList | null) => {
    if (!list?.length) return;
    const ok: File[] = [];
    const bad: string[] = [];
    Array.from(list).forEach((file) => {
      const problem = labFileProblem(file);
      if (problem) bad.push(t(`problem.${problem}`, { name: file.name, max: LAB_FILE_MAX_MB }));
      else ok.push(file);
    });
    setProblems(bad);
    if (ok.length) onFiles(ok);
  };

  return (
    <div className="space-y-1.5">
      <div
        onDragOver={(e) => { if (disabled) return; e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); if (!disabled) pick(e.dataTransfer.files); }}
        className={cn('flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border p-2 transition-colors', dragOver && 'border-primary bg-primary/5')}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={LAB_FILE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-label={t('add')}
          onChange={(e) => { pick(e.target.files); e.target.value = ''; }}
        />
        <span className="text-xs text-muted-foreground">{t('hint', { max: LAB_FILE_MAX_MB })}</span>
        <Button type="button" variant="outline" size="sm" data-help-id={helpId} className="shrink-0 gap-1.5" onClick={() => inputRef.current?.click()} disabled={disabled}>
          <Upload className="h-3.5 w-3.5" />
          {t('add')}
        </Button>
      </div>
      {problems.length > 0 && (
        <ul role="alert" className="list-disc rounded-md border border-destructive/40 bg-destructive/5 py-1.5 pl-6 pr-3 text-xs text-destructive">
          {problems.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}
    </div>
  );
}

/** Archivos elegidos en el formulario: se suben al guardar. `existing` ya está en la solicitud. */
export function LabRequestFilePicker({
  files, existing = [], onChange, disabled, helpId,
}: { files: File[]; existing?: LabRequestAttachment[]; onChange: (files: File[]) => void; disabled?: boolean; helpId: string }) {
  const t = useTranslations('LabRequestsPage.files');
  return (
    <div className="space-y-1.5">
      {(existing.length > 0 || files.length > 0) && (
        <ul className="space-y-1.5">
          {existing.map((a) => <FileRow key={a.id} name={a.file_name} meta={t('uploaded')} />)}
          {files.map((file, index) => (
            <FileRow key={`${file.name}-${file.size}-${file.lastModified}-${index}`} name={file.name} meta={formatSize(file.size)}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 hover:bg-destructive/10 hover:text-destructive"
                aria-label={t('remove', { name: file.name })}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                disabled={disabled}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </FileRow>
          ))}
        </ul>
      )}
      <DropZone helpId={helpId} disabled={disabled} onFiles={(picked) => onChange([...files, ...picked])} />
    </div>
  );
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'archivo';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Archivos en el detalle: descargar, agregar y quitar. */
export function LabRequestFilesSection({
  requestId, itemId = null, attachments, canEdit, onChanged,
}: {
  requestId: string;
  /** Archivos de un trabajo; null = de toda la solicitud. */
  itemId?: string | null;
  attachments: LabRequestAttachment[];
  canEdit: boolean;
  onChanged: (detail: LabRequestDetail) => void;
}) {
  const t = useTranslations('LabRequestsPage.files');
  const { toast } = useToast();
  const [toDelete, setToDelete] = React.useState<LabRequestAttachment | null>(null);
  const [downloadingId, setDownloadingId] = React.useState<number | null>(null);

  const refresh = () => {
    // Pudo guardarse una parte: se muestra lo que quedó. El aviso del error ya se ve.
    fetchLabRequest(requestId).then(onChanged).catch(() => undefined);
  };

  const upload = useAsyncAction(
    async (files: File[]) => {
      let last: LabRequestDetail | null = null;
      for (const file of files) {
        last = await uploadLabRequestFile(requestId, file, itemId, { timeoutMs: REQUEST_TIMEOUT_MS.longRunning });
      }
      return last;
    },
    {
      onSuccess: (detail) => { if (detail) onChanged(detail); toast({ title: t('uploadedToast') }); },
      onError: refresh,
      errorTitle: t('uploadError'),
    },
  );

  const remove = useAsyncAction(
    (attachment: LabRequestAttachment) => deleteLabRequestFile(requestId, attachment.id, { timeoutMs: REQUEST_TIMEOUT_MS.mutation }),
    {
      onSuccess: (detail) => { onChanged(detail); setToDelete(null); },
      errorTitle: t('removeError'),
    },
  );

  const download = useAsyncAction(
    async (attachment: LabRequestAttachment) => {
      setDownloadingId(attachment.id);
      try {
        saveBlob(await fetchLabRequestFile(requestId, attachment.id, { timeoutMs: REQUEST_TIMEOUT_MS.longRunning }), attachment.file_name);
      } finally {
        setDownloadingId(null);
      }
    },
    { errorTitle: t('downloadError') },
  );

  if (!canEdit && attachments.length === 0) return <p className="text-sm text-muted-foreground">{t('empty')}</p>;

  return (
    <div className="space-y-1.5">
      {attachments.length > 0 && (
        <ul className="space-y-1.5">
          {attachments.map((a) => (
            <FileRow key={a.id} name={a.file_name} meta={a.created_at ? formatUtcDateTime(a.created_at) : undefined}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label={t('download', { name: a.file_name })}
                onClick={() => download.run(a)}
                disabled={download.isPending}
              >
                {downloadingId === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              </Button>
              {canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 hover:bg-destructive/10 hover:text-destructive"
                  aria-label={t('remove', { name: a.file_name })}
                  onClick={() => setToDelete(a)}
                  disabled={remove.isPending || upload.isPending}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </FileRow>
          ))}
        </ul>
      )}
      {upload.isPending && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t('uploading')}
        </p>
      )}
      {canEdit && <DropZone helpId="lab-requests.btn.upload-file" disabled={upload.isPending} onFiles={(files) => void upload.run(files)} />}
      <ConfirmActionDialog
        open={toDelete !== null}
        onOpenChange={(open) => { if (!open) setToDelete(null); }}
        title={t('removeTitle')}
        description={t('removeDescription', { name: toDelete?.file_name ?? '' })}
        confirmLabel={t('removeConfirm')}
        cancelLabel={t('cancel')}
        onConfirm={() => { if (toDelete) void remove.run(toDelete); }}
        isPending={remove.isPending}
      />
    </div>
  );
}
