'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Box, FolderUp, Loader2, Scan, Trash2, Upload } from 'lucide-react';

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

import { useHelpScope } from '@/components/help/help-scope';
import { Dental3dViewerDialog } from './viewer-dialog';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { composeHelpId } from '@/lib/help/help-id';
import { dental3dApi } from '@/lib/dental3d/api';
import { getErrorMessage } from '@/lib/error-utils';
import { formatDateTime } from '@/lib/utils';

import type { Dental3dStudy } from '@/lib/dental3d/types';
import type { AestheticBodyFigure } from '@/lib/types';

interface Dental3dStudiesBlockProps {
  patientId: string;
  readOnly?: boolean;
  patientName?: string;
  patientSex?: AestheticBodyFigure | null;
}

const formatSize = (bytes: number) =>
  bytes > 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;

/**
 * Único punto de integración del visor 3D con la ficha del paciente: subir STL y DICOM al servicio
 * dental3d y abrir el visor con los elegidos. La galería de archivos actual no cambia.
 */
export function Dental3dStudiesBlock({ patientId, readOnly = false, patientName, patientSex }: Dental3dStudiesBlockProps) {
  const t = useTranslations('Dental3d.block');
  const locale = useLocale();
  const { toast } = useToast();
  const helpScope = useHelpScope();
  const filesInput = React.useRef<HTMLInputElement>(null);
  const folderInput = React.useRef<HTMLInputElement>(null);
  const [studies, setStudies] = React.useState<Dental3dStudy[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [deleting, setDeleting] = React.useState<Dental3dStudy | null>(null);
  const [viewerIds, setViewerIds] = React.useState<string[] | null>(null);
  const closeViewer = React.useCallback(() => setViewerIds(null), []);

  const load = React.useCallback(async (signal?: AbortSignal) => {
    try {
      setLoadError(null);
      setStudies(await dental3dApi.listStudies(patientId, signal));
    } catch (e) {
      if (!signal?.aborted) setLoadError(getErrorMessage(e));
    }
  }, [patientId]);

  React.useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // El selector de carpeta usa webkitdirectory, que no está en los tipos de React.
  React.useEffect(() => { folderInput.current?.setAttribute('webkitdirectory', ''); }, []);

  const upload = useAsyncAction((files: File[]) => dental3dApi.uploadStudies(patientId, files), {
    onSuccess: async (r) => {
      toast({ title: t('uploaded', { count: r.studies.length }), description: r.warnings.join(' · ') || undefined });
      await load();
      setSelected(new Set(r.studies.map((s) => s.id)));
    },
    errorTitle: t('uploadError'),
  });

  const remove = useAsyncAction((study: Dental3dStudy) => dental3dApi.deleteStudy(patientId, study.id), {
    onSuccess: async () => {
      toast({ title: t('deleted') });
      setDeleting(null);
      await load();
    },
    errorTitle: t('deleteError'),
  });

  const onFiles = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length) upload.run(files);
    if (filesInput.current) filesInput.current.value = '';
    if (folderInput.current) folderInput.current.value = '';
  };

  const toggle = (id: string) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  // El visor se abre a pantalla completa encima de esta vista, que queda montada y vuelve tal cual al cerrar.
  const open = (ids: string[]) => setViewerIds(ids);

  return (
    <section className="mb-4 rounded-lg border bg-card p-3" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-studies')}>
      <div className="flex flex-wrap items-center gap-2">
        <Box className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">{t('title')}</h3>
        <Badge variant="outline" className="text-[10px]">{t('poc')}</Badge>
        <div className="ml-auto flex flex-wrap gap-2">
          {!readOnly && (
            <>
              <input ref={filesInput} type="file" multiple accept=".stl,.dcm,.zip,application/dicom,application/zip" className="hidden"
                onChange={(e) => onFiles(e.target.files)} />
              <input ref={folderInput} type="file" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
              <Button variant="outline" size="sm" loading={upload.isPending} onClick={() => filesInput.current?.click()}
                data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-upload-files')}>
                <Upload className="mr-1.5 h-4 w-4" />{t('uploadFiles')}
              </Button>
              <Button variant="outline" size="sm" disabled={upload.isPending} onClick={() => folderInput.current?.click()}
                data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-upload-folder')}>
                <FolderUp className="mr-1.5 h-4 w-4" />{t('uploadFolder')}
              </Button>
            </>
          )}
          {/* Sin elegir nada se abre con todos los estudios; sin estudios, el visor igual muestra lo clínico */}
          <Button size="sm" disabled={studies === null} onClick={() => open([...selected])}
            data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-open')}>
            <Scan className="mr-1.5 h-4 w-4" />{t('open', { count: selected.size })}
          </Button>
        </div>
      </div>
      {upload.isPending && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />{t('uploading')}
        </p>
      )}

      {loadError ? (
        <div className="mt-2 flex items-center gap-2 text-xs">
          <span className="text-destructive">{t('loadError', { error: loadError })}</span>
          <Button variant="ghost" size="sm" className="h-7" onClick={() => load()}>{t('retry')}</Button>
        </div>
      ) : studies === null ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />{t('loading')}</p>
      ) : studies.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">{t('empty')}</p>
      ) : (
        <ul className="mt-2 divide-y rounded-md border">
          {studies.map((s) => (
            <li key={s.id} className="flex items-center gap-2 px-2 py-1.5 text-sm">
              <Checkbox checked={selected.has(s.id)} onCheckedChange={() => toggle(s.id)} aria-label={t('select', { name: s.label })} />
              <button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => open([s.id])}
                title={t('openOne', { name: s.label })}>
                {s.label}
              </button>
              <Badge variant="secondary" className="text-[10px] uppercase">{s.kind === 'cbct' ? 'DICOM' : 'STL'}</Badge>
              {s.arch && <Badge variant="outline" className="text-[10px]">{t(`arch.${s.arch}`)}</Badge>}
              <span className="hidden text-xs text-muted-foreground sm:inline">
                {s.kind === 'cbct'
                  ? t('cbctInfo', { slices: s.meta.instances ?? s.fileCount, voxel: s.meta.volume?.spacing[0].toFixed(2) ?? '?' })
                  : t('stlInfo', { triangles: (s.meta.stl?.triangles ?? 0).toLocaleString(locale) })}
                {' · '}{formatSize(s.sizeBytes)} · {formatDateTime(s.createdAt)}
              </span>
              {!readOnly && (
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleting(s)} aria-label={t('delete', { name: s.label })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dental3dViewerDialog patientId={patientId} studyIds={viewerIds} onClose={closeViewer} patientName={patientName} patientSex={patientSex} readOnly={readOnly} />

      <AlertDialog open={!!deleting} onOpenChange={(next) => { if (!next && !remove.isPending) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteDescription', { name: deleting?.label ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" disabled={remove.isPending}
              onClick={(e) => { e.preventDefault(); if (deleting) remove.run(deleting); }}>
              {remove.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{t('confirmDelete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
