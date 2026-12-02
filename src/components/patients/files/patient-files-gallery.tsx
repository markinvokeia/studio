'use client';

import * as React from 'react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Download, Eye, FolderArchive, Loader2, MoreHorizontal, PenLine, Plus, RefreshCw, Search, Tag, Trash2, Upload, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

import { useHelpScope } from '@/components/help/help-scope';
import { useAsyncAction } from '@/hooks/use-async-action';
import { usePatientFiles } from '@/hooks/use-patient-files';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDateTime, formatDisplayDateWithWeekday, formatDisplayDate } from '@/lib/utils';
import { getPatientFileUrl } from '@/services/patient-files';

import { CLINICAL_HISTORY_PERMISSIONS } from '@/constants/permissions';
import type { PatientFile } from '@/lib/types';
import { FileThumb } from './file-thumb';
import { allTags, type FileFilters, filterFiles, groupByDay, NO_FILTERS, type OriginFilter, type TypeFilter } from './file-utils';
import { FileViewer } from './file-viewer';
import { TagInput, useTagCatalog } from './tag-input';
import { UploadFilesDialog } from './upload-files-dialog';
import { useFileActions, useFileErrorMessage } from './use-file-actions';
import { useLocale } from 'next-intl';

interface PatientFilesGalleryProps {
  patientId: string;
  /** Se incrementa para abrir la subida desde afuera (menú «Agregar documento») */
  createTrigger?: number;
  readOnly?: boolean;
}

/**
 * Fotos y archivos del paciente: subida con nombre, galería por día con filtros, y visor con
 * línea de tiempo, comparación, etiquetas, anotaciones y edición.
 */
export function PatientFilesGallery({ patientId, createTrigger = 0, readOnly = false }: PatientFilesGalleryProps) {
  const t = useTranslations('PatientFiles');
  const tHistory = useTranslations('ClinicHistoryPage');
  const locale = useLocale();
  const helpScope = useHelpScope();
  const { toast } = useToast();
  const describeError = useFileErrorMessage();
  const { hasPermission } = usePermissions();
  const { files, isLoading, isError, legacy, reload } = usePatientFiles(patientId);
  const actions = useFileActions(patientId);

  const canUpload = !readOnly;
  const canEdit = !readOnly && !legacy && hasPermission(CLINICAL_HISTORY_PERMISSIONS.DOCS_EDIT);
  const canDelete = !readOnly;

  const [filters, setFilters] = React.useState<FileFilters>(NO_FILTERS);
  const [newestFirst, setNewestFirst] = React.useState(true);
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [droppedFiles, setDroppedFiles] = React.useState<File[] | undefined>(undefined);
  const [isDragOver, setIsDragOver] = React.useState(false);
  const [viewer, setViewer] = React.useState<{ key: string } | null>(null);
  const [details, setDetails] = React.useState<{ file: PatientFile; name: string; tags: string[] } | null>(null);
  const [deleting, setDeleting] = React.useState<PatientFile | null>(null);
  const catalog = useTagCatalog(!!details);

  React.useEffect(() => {
    if (createTrigger > 0 && canUpload) setUploadOpen(true);
  }, [createTrigger]); // eslint-disable-line react-hooks/exhaustive-deps -- sólo al pedirlo

  const tags = React.useMemo(() => allTags(files), [files]);
  const filtered = React.useMemo(() => filterFiles(files, filters), [files, filters]);
  const days = React.useMemo(() => {
    const groups = groupByDay(filtered).map((g) => ({ ...g, files: newestFirst ? [...g.files].reverse() : g.files }));
    return newestFirst ? groups.reverse() : groups;
  }, [filtered, newestFirst]);
  const hasFilters = filters.type !== 'all' || filters.origin !== 'all' || !!filters.tag || !!filters.search.trim();

  const saveDetails = useAsyncAction(async () => {
    if (!details) return;
    await actions.update(details.file, { displayName: details.name, tags: details.tags });
  }, {
    describeError,
    onSuccess: () => { setDetails(null); toast({ title: t('toast.detailsSaved') }); },
  });

  const remove = useAsyncAction(async () => { if (deleting) await actions.remove(deleting); }, {
    describeError,
    onSuccess: () => { setDeleting(null); toast({ title: t('toast.deleted') }); },
  });

  const download = async (file: PatientFile) => {
    try {
      const href = await getPatientFileUrl(file, patientId);
      if (!href) throw new Error('empty');
      const link = document.createElement('a');
      link.href = href;
      link.download = `${file.name}${file.originalName.match(/\.[^.]+$/)?.[0] ?? ''}`;
      link.click();
    } catch {
      toast({ variant: 'destructive', title: t('errors.download') });
    }
  };

  const openUpload = (dropped?: File[]) => {
    setDroppedFiles(dropped);
    setUploadOpen(true);
  };

  const dayLabel = (day: string) => (day ? formatDisplayDateWithWeekday(day, locale) : t('noDate'));

  return (
    <>
      <div
        data-help-id={composeHelpId(helpScope, 'section', 'documents')}
        className={cn('relative w-full min-w-0 rounded-xl border-0 bg-card p-3 text-card-foreground shadow-sm sm:p-6', isDragOver && 'ring-2 ring-primary ring-offset-2')}
        onDragOver={(e) => { if (canUpload && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setIsDragOver(true); } }}
        onDragLeave={(e) => { if (e.currentTarget === e.target) setIsDragOver(false); }}
        onDrop={(e) => {
          if (!canUpload) return;
          e.preventDefault();
          setIsDragOver(false);
          if (e.dataTransfer.files?.length) openUpload(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xl font-bold text-card-foreground">{tHistory('tabs.documents')}</h3>
            {!isLoading && files.length > 0 && <p className="text-xs text-muted-foreground">{t('count', { count: files.length })}</p>}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => void reload()} aria-label={t('refresh')} title={t('refresh')}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            {canUpload && (
              <Button data-help-id={composeHelpId(helpScope, 'btn', 'documents-add')} onClick={() => openUpload()} variant="outline" size="sm">
                <Upload className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">{tHistory('documents.add')}</span>
              </Button>
            )}
          </div>
        </div>

        {files.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2" data-help-id={composeHelpId(helpScope, 'section', 'documents-filters')}>
            <div className="relative min-w-[10rem] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                data-help-id={composeHelpId(helpScope, 'field', 'documents-search')}
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                placeholder={t('filters.search')}
                aria-label={t('filters.search')}
                className="h-9 pl-8"
              />
            </div>
            <Select value={filters.type} onValueChange={(type) => setFilters((f) => ({ ...f, type: type as TypeFilter }))}>
              <SelectTrigger className="h-9 w-[8.5rem]" aria-label={t('filters.type')} data-help-id={composeHelpId(helpScope, 'field', 'documents-filter-type')}><SelectValue /></SelectTrigger>
              <SelectContent>
                {(['all', 'image', 'pdf', 'other'] as TypeFilter[]).map((type) => <SelectItem key={type} value={type}>{t(`types.${type}`)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.origin} onValueChange={(origin) => setFilters((f) => ({ ...f, origin: origin as OriginFilter }))}>
              <SelectTrigger className="h-9 w-[9.5rem]" aria-label={t('filters.origin')} data-help-id={composeHelpId(helpScope, 'field', 'documents-filter-origin')}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('filters.allOrigins')}</SelectItem>
                <SelectItem value="profile">{t('origin.profile')}</SelectItem>
                <SelectItem value="session">{t('origin.session')}</SelectItem>
              </SelectContent>
            </Select>
            {tags.length > 0 && (
              <Select value={filters.tag ?? '__all'} onValueChange={(tag) => setFilters((f) => ({ ...f, tag: tag === '__all' ? null : tag }))}>
                <SelectTrigger className="h-9 w-[9.5rem]" aria-label={t('filters.tag')} data-help-id={composeHelpId(helpScope, 'field', 'documents-filter-tag')}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">{t('filters.allTags')}</SelectItem>
                  {tags.map((tag) => <SelectItem key={tag} value={tag}>{tag}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => setNewestFirst((v) => !v)}
              aria-label={newestFirst ? t('sort.newestFirst') : t('sort.oldestFirst')}
              title={newestFirst ? t('sort.newestFirst') : t('sort.oldestFirst')}
              data-help-id={composeHelpId(helpScope, 'btn', 'documents-sort')}
            >
              {newestFirst ? <ArrowDownWideNarrow className="h-4 w-4" /> : <ArrowUpNarrowWide className="h-4 w-4" />}
            </Button>
            {hasFilters && (
              <Button variant="ghost" size="sm" className="h-9" onClick={() => setFilters(NO_FILTERS)}>
                <X className="mr-1 h-3.5 w-3.5" />{t('filters.clear')}
              </Button>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-[4/3] w-full rounded-xl" />)}
          </div>
        ) : isError ? (
          <div className="flex h-40 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed text-muted-foreground">
            <p className="text-sm">{t('loadError')}</p>
            <Button size="sm" variant="outline" onClick={() => void reload(false)}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />{t('retry')}</Button>
          </div>
        ) : files.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed text-muted-foreground">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted"><FolderArchive className="h-7 w-7" /></div>
            <p className="text-sm">{tHistory('documents.noDocuments')}</p>
            {canUpload && (
              <Button size="sm" variant="outline" onClick={() => openUpload()}>
                <Plus className="mr-1 h-3 w-3" />{tHistory('documents.add')}
              </Button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-32 flex-col items-center justify-center gap-2 text-muted-foreground">
            <p className="text-sm">{t('noResults')}</p>
            <Button size="sm" variant="link" onClick={() => setFilters(NO_FILTERS)}>{t('filters.clear')}</Button>
          </div>
        ) : (
          <div className="space-y-5">
            {days.map(({ day, files: dayFiles }) => (
              <section key={day || 'no-date'} aria-label={dayLabel(day)}>
                <div className="mb-2 flex items-center gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground first-letter:uppercase">{dayLabel(day)}</h4>
                  <span className="text-xs text-muted-foreground/70">· {t('count', { count: dayFiles.length })}</span>
                  <div className="h-px flex-1 bg-border" />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {dayFiles.map((file, i) => (
                    <FileCard
                      key={file.key}
                      file={file}
                      patientId={patientId}
                      helpId={i === 0 && day === days[0].day ? composeHelpId(helpScope, 'section', 'documents-card') : undefined}
                      canEdit={canEdit}
                      canDelete={canDelete && file.source === 'profile'}
                      onOpen={() => setViewer({ key: file.key })}
                      onDetails={() => setDetails({ file, name: file.name, tags: file.tags })}
                      onDownload={() => void download(file)}
                      onDelete={() => setDeleting(file)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-xl bg-primary/10 backdrop-blur-[1px]">
            <div className="flex items-center gap-2 rounded-full bg-background px-4 py-2 text-sm font-medium shadow">
              <Upload className="h-4 w-4 text-primary" />{t('dropHere')}
            </div>
          </div>
        )}
      </div>

      <UploadFilesDialog
        open={uploadOpen}
        onOpenChange={(open) => { setUploadOpen(open); if (!open) setDroppedFiles(undefined); }}
        patientId={patientId}
        legacy={legacy}
        initialFiles={droppedFiles}
      />

      <FileViewer
        open={!!viewer}
        onOpenChange={(open) => { if (!open) setViewer(null); }}
        files={files}
        patientId={patientId}
        initialKey={viewer?.key ?? null}
        initialType={filters.type}
        initialTag={filters.tag}
        canEdit={canEdit}
        canDelete={canDelete}
      />

      <Dialog open={!!details} onOpenChange={(open) => { if (!open && !saveDetails.isPending) setDetails(null); }}>
        <DialogContent maxWidth="md" confirmOnClose isDirty={!!details && (details.name !== details.file.name || details.tags.join('|') !== details.file.tags.join('|')) && !saveDetails.isPending}>
          <DialogHeader><DialogTitle>{t('detailsDialog.title')}</DialogTitle></DialogHeader>
          {details && (
            <form id="file-details-form" onSubmit={(e) => { e.preventDefault(); if (details.name.trim()) void saveDetails.run(); }}>
              <DialogBody className="space-y-4 px-6 py-5">
                <div className="space-y-1.5">
                  <Label htmlFor="file-details-name">{t('detailsDialog.name')}</Label>
                  <Input id="file-details-name" autoFocus maxLength={120} value={details.name} disabled={saveDetails.isPending} onChange={(e) => setDetails({ ...details, name: e.target.value })} aria-invalid={!details.name.trim() || undefined} data-help-id={composeHelpId(helpScope, 'field', 'documents-rename')} />
                  {!details.name.trim() && <p className="text-xs text-destructive">{t('upload.nameRequired')}</p>}
                  <p className="text-xs text-muted-foreground">{t('detailsDialog.original', { name: details.file.originalName })}</p>
                </div>
                <div className="space-y-1.5">
                  <Label>{t('detailsDialog.tags')}</Label>
                  <TagInput value={details.tags} onChange={(next) => setDetails({ ...details, tags: next })} suggestions={catalog} disabled={saveDetails.isPending} />
                </div>
              </DialogBody>
            </form>
          )}
          <DialogFooter className="gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" disabled={saveDetails.isPending} onClick={() => setDetails(null)}>{t('viewer.cancel')}</Button>
            <Button type="submit" form="file-details-form" loading={saveDetails.isPending} disabled={!details?.name.trim()}>{t('viewer.save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(next) => { if (!next && !remove.isPending) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteDialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteDialog.description', { name: deleting?.name ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>{t('viewer.cancel')}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" disabled={remove.isPending} onClick={(e) => { e.preventDefault(); void remove.run(); }}>
              {remove.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('deleteDialog.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

interface FileCardProps {
  file: PatientFile;
  patientId: string;
  helpId?: string;
  canEdit: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onDetails: () => void;
  onDownload: () => void;
  onDelete: () => void;
}

function FileCard({ file, patientId, helpId, canEdit, canDelete, onOpen, onDetails, onDownload, onDelete }: FileCardProps) {
  const t = useTranslations('PatientFiles');
  return (
    <div data-help-id={helpId} className="group relative flex flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md">
      <button type="button" onClick={onOpen} className="relative aspect-[4/3] w-full overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={t('open', { name: file.name })}>
        <FileThumb file={file} patientId={patientId} className="transition-transform duration-300 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
          <Eye className="h-6 w-6 text-white" />
        </div>
        <Badge variant={file.source === 'session' ? 'secondary' : 'outline'} className="pointer-events-none absolute left-2 top-2 bg-background/90 text-[10px]">
          {file.source === 'session' ? t('origin.sessionOf', { date: formatDisplayDate(file.sessionDate) }) : file.kind === 'pdf' ? 'PDF' : t('origin.profile')}
        </Badge>
        {file.annotations.length > 0 && (
          <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white" title={t('annotationsCount', { count: file.annotations.length })}>
            <PenLine className="h-3 w-3" />{file.annotations.length}
          </span>
        )}
      </button>
      <div className="flex min-w-0 items-start gap-1 p-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight" title={file.name}>{file.name}</p>
          <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
            {file.uploadedAt ? formatDateTime(file.uploadedAt) : t('noDate')}
            {file.editedAt && <span className="ml-1 text-amber-600 dark:text-amber-400">· {t('edited')}</span>}
          </p>
          {file.tags.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {file.tags.slice(0, 3).map((tag) => <span key={tag} className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary dark:bg-link/15 dark:text-link">{tag}</span>)}
              {file.tags.length > 3 && <span className="text-[10px] text-muted-foreground">+{file.tags.length - 3}</span>}
            </div>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={t('actions')}><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onOpen}><Eye className="mr-2 h-4 w-4" />{t('view')}</DropdownMenuItem>
            {canEdit && <DropdownMenuItem onClick={onDetails}><Tag className="mr-2 h-4 w-4" />{t('detailsDialog.title')}</DropdownMenuItem>}
            <DropdownMenuItem onClick={onDownload}><Download className="mr-2 h-4 w-4" />{t('viewer.download')}</DropdownMenuItem>
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" />{t('viewer.delete')}</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
