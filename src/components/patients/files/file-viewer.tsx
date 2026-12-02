'use client';

import * as React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Crop,
  Download,
  Expand,
  Eye,
  EyeOff,
  FileText,
  GitCompareArrows,
  Hand,
  Loader2,
  MapPin,
  Maximize,
  Minimize,
  Minus,
  MousePointer2,
  Pencil,
  PenLine,
  Shapes,
  Tag,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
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
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { useHelpScope } from '@/components/help/help-scope';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDateTime, formatDisplayDate } from '@/lib/utils';
import { getPatientFileUrl } from '@/services/patient-files';

import type { PatientFile, PatientFileAnnotation, PatientFileAnnotationKind } from '@/lib/types';
import { type AnnotationDraft, AnnotationLayer } from './annotation-layer';
import { CompareView } from './compare-view';
import { FileThumb } from './file-thumb';
import { allTags, annotationAnchor, ANNOTATION_COLORS, DEFAULT_ANNOTATION_COLOR, filterFiles, groupByDay, type TypeFilter } from './file-utils';
import { ImageEditorDialog } from './image-editor-dialog';
import { TagInput, useTagCatalog } from './tag-input';
import { TimelinePanel } from './timeline-panel';
import { useFileActions, useFileErrorMessage } from './use-file-actions';
import { useImageSize, usePatientFileUrl } from './use-file-url';
import { FIT_VIEW, type ZoomControls, ZoomStage, type ZoomView } from './zoom-stage';

export const TOOL_ICONS: Record<PatientFileAnnotationKind, React.ComponentType<{ className?: string }>> = {
  point: MapPin,
  line: Minus,
  circle: Circle,
  area: Shapes,
};

const TYPE_FILTERS: TypeFilter[] = ['all', 'image', 'pdf', 'other'];

export interface FileViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  files: PatientFile[];
  patientId: string;
  initialKey: string | null;
  initialType?: TypeFilter;
  initialTag?: string | null;
  /** Renombrar, etiquetar, anotar, editar */
  canEdit: boolean;
  canDelete: boolean;
}

export function FileViewer(props: FileViewerProps) {
  if (!props.open) return null;
  return <FileViewerContent {...props} />;
}

/** Pantalla completa del navegador sobre toda la página (los menús y diálogos siguen viéndose) */
function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  React.useEffect(() => {
    const sync = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);
  const toggle = React.useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);
  return { isFullscreen, toggle, supported: typeof document !== 'undefined' && !!document.fullscreenEnabled };
}

function FileViewerContent({ open, onOpenChange, files, patientId, initialKey, initialType = 'all', initialTag = null, canEdit, canDelete }: FileViewerProps) {
  const t = useTranslations('PatientFiles.viewer');
  const tFiles = useTranslations('PatientFiles');
  const helpScope = useHelpScope();
  const { toast } = useToast();
  const describeError = useFileErrorMessage();
  const actions = useFileActions(patientId);
  const catalog = useTagCatalog(canEdit);
  const fullscreen = useFullscreen();
  const zoomRef = React.useRef<ZoomControls>(null);

  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>(initialType);
  const [tagFilter, setTagFilter] = React.useState<string | null>(initialTag);
  const [currentKey, setCurrentKey] = React.useState<string | null>(initialKey);
  const [mode, setMode] = React.useState<'view' | 'compare'>('view');
  const [panelTab, setPanelTab] = React.useState<'timeline' | 'annotations'>('timeline');
  const [compareKeys, setCompareKeys] = React.useState<{ a: string; b: string } | null>(null);
  const [annotating, setAnnotating] = React.useState(false);
  const [tool, setTool] = React.useState<PatientFileAnnotationKind | null>(null);
  const [panMode, setPanMode] = React.useState(false);
  const [drawColor, setDrawColor] = React.useState<string>(DEFAULT_ANNOTATION_COLOR);
  const [showAnnotations, setShowAnnotations] = React.useState(true);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [hoverId, setHoverId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<(AnnotationDraft & { id?: string; label: string }) | null>(null);
  const [renaming, setRenaming] = React.useState<string | null>(null);
  const [editingTags, setEditingTags] = React.useState<string[] | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deletingAnnotation, setDeletingAnnotation] = React.useState<{ annotation: PatientFileAnnotation; number: number } | null>(null);
  const [view, setView] = React.useState<ZoomView>(FIT_VIEW);

  const tags = React.useMemo(() => allTags(files), [files]);
  const visible = React.useMemo(() => filterFiles(files, { type: typeFilter, tag: tagFilter, origin: 'all', search: '' }), [files, typeFilter, tagFilter]);
  const images = React.useMemo(() => visible.filter((f) => f.kind === 'image'), [visible]);
  const days = React.useMemo(() => groupByDay(visible), [visible]);
  const index = visible.findIndex((f) => f.key === currentKey);
  const current = index >= 0 ? visible[index] : visible.at(-1) ?? null;

  // El archivo actual se cae de la lista (filtro, borrado, versión editada): el más cercano
  React.useEffect(() => {
    if (!visible.length) return;
    if (!currentKey || !visible.some((f) => f.key === currentKey)) setCurrentKey(visible.at(-1)!.key);
  }, [visible, currentKey]);

  // Al cambiar de archivo se sueltan las herramientas y el zoom
  React.useEffect(() => {
    setView(FIT_VIEW);
    setSelectedId(null);
    setDraft(null);
    setRenaming(null);
    setEditingTags(null);
  }, [current?.key]);

  const go = React.useCallback((delta: number) => {
    if (!visible.length) return;
    const i = Math.max(0, Math.min(visible.length - 1, (index < 0 ? visible.length - 1 : index) + delta));
    setCurrentKey(visible[i].key);
  }, [visible, index]);

  // Precarga de las vecinas
  React.useEffect(() => {
    for (const neighbor of [visible[index - 1], visible[index + 1]]) {
      if (neighbor?.kind === 'image') getPatientFileUrl(neighbor, patientId).catch(() => undefined);
    }
  }, [visible, index, patientId]);

  const busy = !!draft || renaming !== null || editingTags !== null;

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="slider"]')) return;
      if (busy || mode === 'compare' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'Home') { e.preventDefault(); go(-visible.length); }
      else if (e.key === 'End') { e.preventDefault(); go(visible.length); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomRef.current?.zoomIn(); }
      else if (e.key === '-') { e.preventDefault(); zoomRef.current?.zoomOut(); }
      else if (e.key === '0') { e.preventDefault(); zoomRef.current?.fit(); }
      else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); fullscreen.toggle(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, go, busy, mode, visible.length, fullscreen]);

  const url = usePatientFileUrl(current, patientId);
  const natural = useImageSize(current?.kind === 'image' ? url : null);
  const aspect = natural ? natural.height / natural.width : null;
  const canEditCurrent = canEdit && !!current;
  const canAnnotate = canEditCurrent && current?.kind === 'image';
  const canCrop = canEditCurrent && current?.kind === 'image' && current.source === 'profile' && !!current.metaId;
  const canDeleteCurrent = canDelete && current?.source === 'profile';

  // ─── Acciones ──────────────────────────────────────────────────────────────

  const rename = useAsyncAction(async (name: string) => { if (current) await actions.rename(current, name); }, {
    describeError,
    onSuccess: () => { setRenaming(null); toast({ title: tFiles('toast.renamed') }); },
  });
  const saveTags = useAsyncAction(async (next: string[]) => { if (current) await actions.update(current, { tags: next }); }, {
    describeError,
    onSuccess: () => { setEditingTags(null); toast({ title: tFiles('toast.tagsSaved') }); },
  });
  const saveAnnotation = useAsyncAction(async () => {
    if (!current || !draft) return null;
    return actions.saveAnnotation(current, { id: draft.id, kind: draft.kind, geometry: draft.geometry, label: draft.label.trim(), color: draft.color });
  }, {
    describeError,
    onSuccess: (meta) => {
      const isNew = !draft?.id;
      setDraft(null);
      if (meta && isNew) setSelectedId(meta.annotations.at(-1)?.id ?? null);
    },
  });
  const moveAnnotation = useAsyncAction(async (annotation: PatientFileAnnotation, geometry: PatientFileAnnotation['geometry']) => {
    if (current) await actions.saveAnnotation(current, { id: annotation.id, kind: annotation.kind, geometry, label: annotation.label, color: annotation.color });
  }, { describeError });
  const removeAnnotation = useAsyncAction(async () => { if (deletingAnnotation) await actions.deleteAnnotation(deletingAnnotation.annotation.id); }, {
    describeError,
    onSuccess: () => { setDeletingAnnotation(null); setSelectedId(null); toast({ title: tFiles('toast.annotationDeleted') }); },
  });
  const removeFile = useAsyncAction(async () => {
    if (!current) return;
    const neighbor = visible[index + 1] ?? visible[index - 1] ?? null;
    await actions.remove(current);
    return neighbor;
  }, {
    describeError,
    onSuccess: (neighbor) => {
      setConfirmDelete(false);
      toast({ title: tFiles('toast.deleted') });
      if (neighbor) setCurrentKey(neighbor.key);
      else onOpenChange(false);
    },
  });

  const download = async () => {
    if (!current) return;
    try {
      const href = url ?? await getPatientFileUrl(current, patientId);
      if (!href) throw new Error('empty');
      const link = document.createElement('a');
      link.href = href;
      const ext = current.originalName.match(/\.[^.]+$/)?.[0] ?? '';
      link.download = `${current.name}${ext}`;
      link.click();
    } catch {
      toast({ variant: 'destructive', title: tFiles('errors.download') });
    }
  };

  const startCompare = () => {
    if (images.length < 2 || !current) return;
    // Antes (A) la primera foto y después (B) la actual; si la actual es la primera, B es la última
    const isFirst = current.key === images[0].key;
    const a = isFirst ? current.key : images[0].key;
    const b = isFirst || current.kind !== 'image' ? images.at(-1)!.key : current.key;
    setCompareKeys({ a, b });
    setMode('compare');
    stopAnnotating();
  };

  const stopAnnotating = () => {
    setAnnotating(false);
    setTool(null);
    setDraft(null);
  };

  const startAnnotating = () => {
    setAnnotating(true);
    setShowAnnotations(true);
    setPanMode(false);
    setPanelTab('annotations');
  };

  const currentDayCount = current ? visible.filter((f) => f.day === current.day).length : 0;
  const dayIndex = current ? visible.filter((f) => f.day === current.day).findIndex((f) => f.key === current.key) : -1;
  const originLabel = (f: PatientFile) => (f.source === 'session' ? tFiles('origin.sessionOf', { date: formatDisplayDate(f.sessionDate) }) : tFiles('origin.profile'));

  // ─── Partes ────────────────────────────────────────────────────────────────

  const header = (
    <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b py-2 pl-4 pr-16 sm:pl-5 sm:pr-20">
      <div className="flex min-w-[10rem] flex-1 items-center gap-1.5">
        {renaming !== null && current ? (
          <form className="flex w-full max-w-xl items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (renaming.trim()) void rename.run(renaming); }}>
            <Input
              autoFocus
              value={renaming}
              maxLength={120}
              disabled={rename.isPending}
              aria-label={t('rename')}
              className="h-9 text-base font-semibold"
              onChange={(e) => setRenaming(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setRenaming(null); } }}
            />
            <Button type="submit" size="icon" className="h-9 w-9 shrink-0" loading={rename.isPending} disabled={!renaming.trim()} aria-label={t('saveName')}><Check className="h-4 w-4" /></Button>
            <Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" disabled={rename.isPending} onClick={() => setRenaming(null)} aria-label={t('cancel')}><X className="h-4 w-4" /></Button>
          </form>
        ) : (
          <>
            <DialogTitle className="truncate text-base font-semibold sm:text-lg">{mode === 'compare' ? t('compare') : current?.name ?? t('title')}</DialogTitle>
            {canEditCurrent && mode === 'view' && (
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground" onClick={() => setRenaming(current!.name)} aria-label={t('rename')} title={t('rename')} data-help-id={composeHelpId(helpScope, 'btn', 'viewer-rename')}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
            <DialogDescription className="sr-only">{current ? `${current.name} · ${formatDateTime(current.uploadedAt)}` : t('title')}</DialogDescription>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {mode === 'view' ? (
          <>
            <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5" disabled={images.length < 2} onClick={startCompare} data-help-id={composeHelpId(helpScope, 'btn', 'viewer-compare')} title={images.length < 2 ? t('compareNeedsTwo') : undefined}>
              <GitCompareArrows className="h-4 w-4" /><span className="hidden lg:inline">{t('compare')}</span>
            </Button>
            {canAnnotate && (
              <Button type="button" variant={annotating ? 'secondary' : 'ghost'} size="sm" className="h-9 gap-1.5" aria-pressed={annotating} onClick={() => (annotating ? stopAnnotating() : startAnnotating())} data-help-id={composeHelpId(helpScope, 'btn', 'viewer-annotate')}>
                <PenLine className="h-4 w-4" /><span className="hidden lg:inline">{t('annotate')}</span>
              </Button>
            )}
            {canEditCurrent && (
              <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5" onClick={() => setEditingTags(current!.tags)} data-help-id={composeHelpId(helpScope, 'btn', 'viewer-tags')}>
                <Tag className="h-4 w-4" /><span className="hidden lg:inline">{t('tags')}</span>
              </Button>
            )}
            {canCrop && (
              <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5" onClick={() => { stopAnnotating(); setEditorOpen(true); }} data-help-id={composeHelpId(helpScope, 'btn', 'viewer-edit')}>
                <Crop className="h-4 w-4" /><span className="hidden lg:inline">{t('edit')}</span>
              </Button>
            )}
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={download} disabled={!current} aria-label={t('download')} title={t('download')} data-help-id={composeHelpId(helpScope, 'btn', 'viewer-download')}>
              <Download className="h-4 w-4" />
            </Button>
            {canDeleteCurrent && (
              <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)} aria-label={t('delete')} title={t('delete')}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </>
        ) : (
          <>
            <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5" onClick={() => setShowAnnotations((v) => !v)} aria-pressed={showAnnotations}>
              {showAnnotations ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}<span className="hidden sm:inline">{t('annotations')}</span>
            </Button>
            <Button type="button" variant="secondary" size="sm" className="h-9" onClick={() => setMode('view')}>{t('closeCompare')}</Button>
          </>
        )}
        {fullscreen.supported && (
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={fullscreen.toggle} aria-pressed={fullscreen.isFullscreen} aria-label={fullscreen.isFullscreen ? t('exitFullscreen') : t('fullscreen')} title={`${fullscreen.isFullscreen ? t('exitFullscreen') : t('fullscreen')} (F)`} data-help-id={composeHelpId(helpScope, 'btn', 'viewer-fullscreen')}>
            {fullscreen.isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </Button>
        )}
      </div>
    </div>
  );

  const toolbar = annotating && canAnnotate && mode === 'view' && (
    <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2 sm:px-5" data-help-id={composeHelpId(helpScope, 'section', 'viewer-tools')}>
      <div role="group" aria-label={t('tools')} className="inline-flex gap-0.5 rounded-xl border bg-background p-0.5">
        <ToolButton active={tool === null && !panMode} onClick={() => { setTool(null); setPanMode(false); }} label={t('toolSelect')} icon={MousePointer2} />
        {(['point', 'line', 'circle', 'area'] as PatientFileAnnotationKind[]).map((k) => (
          <ToolButton key={k} active={tool === k} onClick={() => { setTool(k); setPanMode(false); setSelectedId(null); }} label={t(`toolsKind.${k}`)} icon={TOOL_ICONS[k]} helpId={composeHelpId(helpScope, 'btn', `viewer-tool-${k}`)} />
        ))}
      </div>
      <div role="radiogroup" aria-label={t('color')} className="flex items-center gap-1.5">
        {ANNOTATION_COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={drawColor === c} aria-label={c} onClick={() => setDrawColor(c)} className={cn('h-6 w-6 rounded-full border-2 shadow-sm transition-transform', drawColor === c ? 'scale-110 border-foreground' : 'border-border hover:scale-105')} style={{ backgroundColor: c }} />
        ))}
      </div>
      <p className="hidden flex-1 text-xs text-muted-foreground md:block">{tool ? t(`toolHint.${tool}`) : t('toolHint.select')}</p>
      <Button type="button" size="sm" variant="secondary" className="ml-auto h-8" onClick={stopAnnotating}>{t('done')}</Button>
    </div>
  );

  const labelCard = (toScreen: (x: number, y: number) => { left: number; top: number }, width: number) => {
    if (!draft) return null;
    const [ax, ay] = annotationAnchor(draft.geometry, draft.kind, aspect ?? 1);
    const p = toScreen(ax, ay);
    const left = Math.max(8, Math.min(p.left + 16, width - 300));
    return (
      <form
        className="absolute z-20 w-[280px] space-y-2 rounded-xl border bg-popover p-3 text-popover-foreground shadow-2xl"
        style={{ left, top: Math.max(8, p.top - 20) }}
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (draft.label.trim()) void saveAnnotation.run(); }}
      >
        <label className="text-xs font-medium text-muted-foreground" htmlFor="annotation-label">{draft.id ? t('editAnnotation') : t('whatAnnotate')}</label>
        <Textarea
          id="annotation-label"
          autoFocus
          rows={3}
          maxLength={500}
          value={draft.label}
          disabled={saveAnnotation.isPending}
          placeholder={t('annotationPlaceholder')}
          className="resize-none text-sm"
          data-help-id={composeHelpId(helpScope, 'field', 'viewer-annotation-label')}
          onChange={(e) => setDraft({ ...draft, label: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (draft.label.trim()) void saveAnnotation.run(); }
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setDraft(null); }
          }}
        />
        <div className="flex items-center gap-1.5">
          {ANNOTATION_COLORS.map((c) => (
            <button key={c} type="button" aria-label={c} aria-pressed={draft.color === c} onClick={() => setDraft({ ...draft, color: c })} className={cn('h-5 w-5 rounded-full border-2 shadow-sm', draft.color === c ? 'border-foreground' : 'border-border')} style={{ backgroundColor: c }} />
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="ghost" className="h-8" disabled={saveAnnotation.isPending} onClick={() => setDraft(null)}>{t('cancel')}</Button>
          <Button type="submit" size="sm" className="h-8" loading={saveAnnotation.isPending} disabled={!draft.label.trim()} data-help-id={composeHelpId(helpScope, 'btn', 'viewer-annotation-save')}>{t('save')}</Button>
        </div>
      </form>
    );
  };

  const isImageReady = current?.kind === 'image' && !!url && !!aspect;

  const stage = () => {
    if (!current) {
      return <div className="grid h-full place-items-center text-sm text-muted-foreground">{t('emptyFiltered')}</div>;
    }
    if (current.kind === 'image') {
      return (
        <>
          {(url === undefined || (url && !aspect)) && (
            <div className="absolute inset-0 grid place-items-center">
              <div className="absolute inset-8 overflow-hidden opacity-40 blur-md"><FileThumb file={current} patientId={patientId} className="object-contain" /></div>
              <Loader2 className="relative h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}
          {url === null && <div className="grid h-full place-items-center text-sm text-destructive">{t('loadError')}</div>}
          {isImageReady && (
            <ZoomStage
              key={current.key}
              aspect={aspect}
              view={view}
              onViewChange={setView}
              controlsRef={zoomRef}
              panEnabled={panMode || (!tool && !draft)}
              onSwipe={annotating ? undefined : (dir) => go(dir)}
              className={cn('animate-in fade-in duration-300', panMode && 'cursor-grab')}
              overlay={({ toScreen, width, zoom }) => labelCard(toScreen, Math.max(width * zoom, 320))}
              // eslint-disable-next-line @next/next/no-img-element -- blob local
              minimap={<img src={url!} alt="" draggable={false} className="h-full w-full" />}
              minimapLabel={t('minimap')}
            >
              {(box) => (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- blob local */}
                  <img src={url!} alt={current.name} draggable={false} className="h-full w-full select-none shadow-xl" />
                  {(showAnnotations || annotating) && (
                    <AnnotationLayer
                      annotations={current.annotations}
                      aspect={aspect!}
                      box={box}
                      tool={annotating && !panMode ? tool : null}
                      editable={annotating && !panMode && !moveAnnotation.isPending}
                      selectedId={selectedId}
                      highlightedId={hoverId}
                      draft={draft}
                      drawColor={drawColor}
                      className={panMode ? 'pointer-events-none' : undefined}
                      onDraft={(d) => setDraft({ ...d, label: '' })}
                      onSelect={setSelectedId}
                      onChange={(id, geometry) => {
                        const annotation = current.annotations.find((a) => a.id === id);
                        if (annotation) void moveAnnotation.run(annotation, geometry);
                      }}
                    />
                  )}
                </>
              )}
            </ZoomStage>
          )}
        </>
      );
    }
    if (current.kind === 'pdf') {
      return url ? (
        <iframe key={current.key} src={url} title={current.name} className="h-full w-full bg-white" />
      ) : url === null ? (
        <div className="grid h-full place-items-center text-sm text-destructive">{t('loadError')}</div>
      ) : (
        <div className="grid h-full place-items-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      );
    }
    return (
      <div className="grid h-full place-items-center">
        <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-10 py-8 text-center shadow-sm">
          <FileText className="h-12 w-12 text-muted-foreground" />
          <p className="max-w-xs truncate text-sm font-medium">{current.originalName || current.name}</p>
          <p className="text-xs text-muted-foreground">{t('noPreview')}</p>
          <Button type="button" onClick={download}><Download className="mr-2 h-4 w-4" />{t('download')}</Button>
        </div>
      </div>
    );
  };

  /** Zoom y paneo, siempre a la vista sobre la imagen */
  const zoomControls = isImageReady && (
    <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-end gap-2" data-help-id={composeHelpId(helpScope, 'section', 'viewer-zoom')}>
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border bg-background/90 p-1 shadow-lg backdrop-blur">
        <StageButton label={`${t('zoomOut')} (−)`} onClick={() => zoomRef.current?.zoomOut()} disabled={view.zoom <= 1}><ZoomOut className="h-4 w-4" /></StageButton>
        <button type="button" onClick={() => zoomRef.current?.fit()} title={`${t('fit')} (0)`} className="h-8 min-w-[3.25rem] rounded-lg px-1.5 text-xs font-semibold tabular-nums hover:bg-muted">
          {Math.round(view.zoom * 100)}%
        </button>
        <StageButton label={`${t('zoomIn')} (+)`} onClick={() => zoomRef.current?.zoomIn()} disabled={view.zoom >= 8}><ZoomIn className="h-4 w-4" /></StageButton>
        <span className="mx-0.5 h-5 w-px bg-border" />
        <StageButton label={`${t('fit')} (0)`} onClick={() => zoomRef.current?.fit()} disabled={view.zoom === 1}><Expand className="h-4 w-4" /></StageButton>
        <StageButton label={t('panMode')} onClick={() => setPanMode((v) => !v)} pressed={panMode} disabled={view.zoom === 1 && !annotating}><Hand className="h-4 w-4" /></StageButton>
      </div>
      {view.zoom > 1 && (
        <div className="pointer-events-auto grid grid-cols-3 gap-0.5 rounded-xl border bg-background/90 p-1 shadow-lg backdrop-blur" role="group" aria-label={t('pan')}>
          <span />
          <StageButton small label={t('panUp')} onClick={() => zoomRef.current?.pan(0, -1)}><ArrowUp className="h-3.5 w-3.5" /></StageButton>
          <span />
          <StageButton small label={t('panLeft')} onClick={() => zoomRef.current?.pan(-1, 0)}><ArrowLeft className="h-3.5 w-3.5" /></StageButton>
          <StageButton small label={t('fit')} onClick={() => zoomRef.current?.fit()}><span className="h-1.5 w-1.5 rounded-full bg-current" /></StageButton>
          <StageButton small label={t('panRight')} onClick={() => zoomRef.current?.pan(1, 0)}><ArrowRight className="h-3.5 w-3.5" /></StageButton>
          <span />
          <StageButton small label={t('panDown')} onClick={() => zoomRef.current?.pan(0, 1)}><ArrowDown className="h-3.5 w-3.5" /></StageButton>
          <span />
        </div>
      )}
    </div>
  );

  /** Pie de la imagen: qué es, cuándo se subió, cuántas anotaciones y sus etiquetas */
  const caption = current && (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t bg-card px-4 py-2.5 text-sm sm:px-5" data-help-id={composeHelpId(helpScope, 'section', 'viewer-caption')}>
      <span className="min-w-0 max-w-full truncate font-semibold">{current.name}</span>
      <span className="tabular-nums text-muted-foreground">{current.uploadedAt ? formatDateTime(current.uploadedAt) : t('noDate')}</span>
      <Badge variant="outline" className="h-5 px-1.5 text-[10px] font-medium">{originLabel(current)}</Badge>
      {current.kind === 'image' && (
        <button
          type="button"
          onClick={() => setPanelTab('annotations')}
          className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-colors hover:bg-muted', current.annotations.length ? 'text-foreground' : 'text-muted-foreground')}
        >
          <PenLine className="h-3.5 w-3.5" />{tFiles('annotationsCount', { count: current.annotations.length })}
        </button>
      )}
      {current.tags.map((tag) => (
        <span key={tag} className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary dark:bg-link/15 dark:text-link">{tag}</span>
      ))}
      <span className="ml-auto text-xs tabular-nums text-muted-foreground">{visible.length ? `${Math.max(index, 0) + 1} / ${visible.length}` : ''}</span>
    </div>
  );

  const infoCard = current && (
    <div className="hidden space-y-2 border-b p-4 lg:block" data-help-id={composeHelpId(helpScope, 'section', 'viewer-info')}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">{t('info.uploaded')}</dt>
        <dd className="tabular-nums">{current.uploadedAt ? formatDateTime(current.uploadedAt) : t('noDate')}{currentDayCount > 1 && <span className="text-muted-foreground"> · {t('ofDay', { n: dayIndex + 1, count: currentDayCount })}</span>}</dd>
        {current.uploadedByName && (<><dt className="text-muted-foreground">{t('info.by')}</dt><dd className="truncate">{current.uploadedByName}</dd></>)}
        <dt className="text-muted-foreground">{t('info.origin')}</dt>
        <dd>{originLabel(current)}</dd>
        {current.originalName && current.originalName !== current.name && (<><dt className="text-muted-foreground">{t('info.file')}</dt><dd className="truncate" title={current.originalName}>{current.originalName}</dd></>)}
        {current.editedAt && (<><dt className="text-muted-foreground">{t('info.edited')}</dt><dd className="text-amber-600 dark:text-amber-400">{formatDateTime(current.editedAt)}{current.editedByName ? ` · ${current.editedByName}` : ''}</dd></>)}
        {current.kind === 'image' && (<><dt className="text-muted-foreground">{t('annotations')}</dt><dd>{current.annotations.length}</dd></>)}
      </dl>
      {editingTags !== null ? (
        <div className="space-y-2">
          <TagInput value={editingTags} onChange={setEditingTags} suggestions={catalog} disabled={saveTags.isPending} autoFocus data-help-id={composeHelpId(helpScope, 'field', 'viewer-tags')} />
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" className="h-8" disabled={saveTags.isPending} onClick={() => setEditingTags(null)}>{t('cancel')}</Button>
            <Button type="button" size="sm" className="h-8" loading={saveTags.isPending} onClick={() => void saveTags.run(editingTags)}>{t('save')}</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1">
          {current.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary dark:bg-link/15 dark:text-link">{tag}</span>
          ))}
          {!current.tags.length && <span className="text-xs text-muted-foreground">{t('noTags')}</span>}
          {canEditCurrent && (
            <Button type="button" variant="ghost" size="sm" className="h-6 px-1.5 text-xs" onClick={() => setEditingTags(current.tags)}>
              <Tag className="mr-1 h-3 w-3" />{current.tags.length ? t('editTags') : t('addTags')}
            </Button>
          )}
        </div>
      )}
    </div>
  );

  const filters = (
    <div className="flex flex-wrap items-center gap-1.5 border-b px-3 py-2" data-help-id={composeHelpId(helpScope, 'section', 'viewer-filters')}>
      {TYPE_FILTERS.map((type) => (
        <button
          key={type}
          type="button"
          aria-pressed={typeFilter === type}
          onClick={() => setTypeFilter(type)}
          className={cn('h-7 rounded-full px-2.5 text-xs font-medium transition-colors', typeFilter === type ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground')}
        >
          {tFiles(`types.${type}`)}
        </button>
      ))}
      {tags.length > 0 && (
        <select
          value={tagFilter ?? ''}
          onChange={(e) => setTagFilter(e.target.value || null)}
          aria-label={tFiles('filters.tag')}
          className="h-7 max-w-[9rem] rounded-full border-0 bg-muted px-2.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">{tFiles('filters.allTags')}</option>
          {tags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
        </select>
      )}
    </div>
  );

  const annotationsList = current?.kind === 'image' ? (
    <div className="flex min-h-0 flex-1 flex-col" data-help-id={composeHelpId(helpScope, 'section', 'viewer-annotations')}>
      <div className="flex items-center justify-between gap-2 px-4 py-2">
        <span className="text-xs text-muted-foreground">{tFiles('annotationsCount', { count: current.annotations.length })}</span>
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setShowAnnotations((v) => !v)} aria-pressed={showAnnotations} disabled={annotating}>
          {showAnnotations || annotating ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {showAnnotations || annotating ? t('hideAnnotations') : t('showAnnotations')}
        </Button>
      </div>
      <ol className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {current.annotations.length === 0 && (
          <li className="space-y-2 px-2 py-3 text-xs text-muted-foreground">
            <p>{t('noAnnotations')}</p>
            {canAnnotate && !annotating && <Button type="button" size="sm" variant="outline" className="h-7" onClick={startAnnotating}><PenLine className="mr-1.5 h-3.5 w-3.5" />{t('annotate')}</Button>}
          </li>
        )}
        {current.annotations.map((a, i) => {
          const Icon = TOOL_ICONS[a.kind];
          return (
            <li
              key={a.id}
              className={cn('group flex cursor-pointer gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-muted', selectedId === a.id && 'bg-muted')}
              onMouseEnter={() => setHoverId(a.id)}
              onMouseLeave={() => setHoverId(null)}
              onClick={() => { setSelectedId(a.id); setShowAnnotations(true); }}
            >
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold shadow-sm ring-1 ring-black/10" style={{ backgroundColor: a.color, color: a.color === '#ffffff' ? '#111' : 'white' }}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm leading-snug">{a.label}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Icon className="h-3 w-3" />{t(`toolsKind.${a.kind}`)}
                  {a.createdByName && <> · {a.createdByName}</>}
                  {a.createdAt && <> · {formatDisplayDate(a.createdAt)}</>}
                </p>
              </div>
              {canAnnotate && (
                <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={t('editAnnotation')} onClick={() => { startAnnotating(); setTool(null); setSelectedId(a.id); setDraft({ id: a.id, kind: a.kind, geometry: a.geometry, color: a.color, label: a.label }); }}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" aria-label={t('deleteAnnotation')} onClick={() => setDeletingAnnotation({ annotation: a, number: i + 1 })}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  ) : (
    <p className="p-4 text-xs text-muted-foreground">{t('annotationsOnlyImages')}</p>
  );

  const sidePanel = (
    <aside className="flex max-h-[42vh] min-h-0 w-full shrink-0 flex-col border-t bg-card lg:max-h-none lg:w-[340px] lg:border-l lg:border-t-0">
      {infoCard}
      <div role="tablist" className="flex gap-1 border-b px-3 pt-2">
        {(['timeline', 'annotations'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={panelTab === tab}
            onClick={() => setPanelTab(tab)}
            className={cn('-mb-px border-b-2 px-2.5 pb-2 text-sm font-medium transition-colors', panelTab === tab ? 'border-primary text-foreground dark:border-link' : 'border-transparent text-muted-foreground hover:text-foreground')}
          >
            {tab === 'timeline' ? t('timeline') : `${t('annotations')}${current?.kind === 'image' ? ` (${current.annotations.length})` : ''}`}
          </button>
        ))}
      </div>
      {panelTab === 'timeline' ? (
        <>
          {filters}
          <TimelinePanel
            days={days}
            currentKey={current?.key ?? null}
            patientId={patientId}
            onSelect={setCurrentKey}
            className="flex-1"
            data-help-id={composeHelpId(helpScope, 'section', 'viewer-slider')}
          />
        </>
      ) : annotationsList}
    </aside>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          maxWidth="full"
          className="!h-[100dvh] !max-h-none !w-screen !max-w-none !rounded-none border-0 bg-background p-0 [&>div>div.absolute>button]:text-foreground"
          onEscapeKeyDown={(e) => {
            if (draft || tool || panMode || renaming !== null || editingTags !== null) {
              e.preventDefault();
              if (draft) setDraft(null);
              else if (tool) setTool(null);
              else if (panMode) setPanMode(false);
              else { setRenaming(null); setEditingTags(null); }
            } else if (mode === 'compare') {
              e.preventDefault();
              setMode('view');
            }
          }}
          data-help-id={composeHelpId(helpScope, 'section', 'documents-viewer')}
        >
          <div className="flex h-full min-h-0 flex-col">
            {header}
            {toolbar}

            {mode === 'compare' && compareKeys ? (
              <div className="min-h-0 flex-1 p-3 sm:p-4">
                <CompareView images={images} patientId={patientId} aKey={compareKeys.a} bKey={compareKeys.b} onChange={(a, b) => setCompareKeys({ a, b })} showAnnotations={showAnnotations} />
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <div className="relative min-h-0 flex-1 bg-muted/60 bg-[radial-gradient(hsl(var(--border))_1px,transparent_1px)] [background-size:18px_18px]" data-help-id={composeHelpId(helpScope, 'section', 'viewer-stage')}>
                    {stage()}
                    {visible.length > 1 && !draft && (
                      <>
                        <NavArrow side="left" disabled={index <= 0} onClick={() => go(-1)} label={t('previous')} />
                        <NavArrow side="right" disabled={index >= visible.length - 1} onClick={() => go(1)} label={t('next')} />
                      </>
                    )}
                    {zoomControls}
                  </div>
                  {caption}
                </div>
                {sidePanel}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {current && editorOpen && (
        <ImageEditorDialog open={editorOpen} onOpenChange={setEditorOpen} file={current} patientId={patientId} onSaved={(key) => setCurrentKey(key)} />
      )}

      <AlertDialog open={confirmDelete} onOpenChange={(next) => { if (!removeFile.isPending) setConfirmDelete(next); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tFiles('deleteDialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>{tFiles('deleteDialog.description', { name: current?.name ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeFile.isPending}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" disabled={removeFile.isPending} onClick={(e) => { e.preventDefault(); void removeFile.run(); }}>
              {removeFile.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {tFiles('deleteDialog.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletingAnnotation} onOpenChange={(next) => { if (!next && !removeAnnotation.isPending) setDeletingAnnotation(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteAnnotationTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteAnnotationDescription', { n: deletingAnnotation?.number ?? 0, label: deletingAnnotation?.annotation.label ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeAnnotation.isPending}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" disabled={removeAnnotation.isPending} onClick={(e) => { e.preventDefault(); void removeAnnotation.run(); }}>
              {removeAnnotation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('deleteAnnotation')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function ToolButton({ active, onClick, label, icon: Icon, helpId }: { active: boolean; onClick: () => void; label: string; icon: React.ComponentType<{ className?: string }>; helpId?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      data-help-id={helpId}
      onClick={onClick}
      className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors', active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}
    >
      <Icon className="h-4 w-4" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function StageButton({ label, onClick, disabled, pressed, small, children }: { label: string; onClick: () => void; disabled?: boolean; pressed?: boolean; small?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        'grid place-items-center rounded-lg text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40',
        small ? 'h-7 w-7' : 'h-8 w-8',
        pressed && 'bg-primary text-primary-foreground hover:bg-primary/90',
      )}
    >
      {children}
    </button>
  );
}

function NavArrow({ side, disabled, onClick, label }: { side: 'left' | 'right'; disabled: boolean; onClick: () => void; label: string }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={`${label} (${side === 'left' ? '←' : '→'})`}
      className={cn(
        'absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border bg-background/85 text-foreground shadow-lg backdrop-blur transition-all hover:scale-105 hover:bg-background disabled:pointer-events-none disabled:opacity-0 sm:grid',
        side === 'left' ? 'left-3' : 'right-3',
      )}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
