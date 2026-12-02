'use client';

import * as React from 'react';
import { ChevronDown, Images } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';

import { cn } from '@/lib/utils';

import type { PatientFile } from '@/lib/types';
import { FileThumb } from './file-thumb';

interface FilesTimelineRowProps {
  day: string;
  files: PatientFile[];
  patientId: string;
  expanded: boolean;
  onToggle: () => void;
  onOpenFile: (key: string) => void;
  dateLabel: string;
  helpId?: string;
}

const COLLAPSED_THUMBS = 5;

/**
 * Entrada de la historia clínica con los archivos subidos al perfil ese día: cuántos y de qué
 * tipo, quién los subió y sus miniaturas. Tocar una abre el visor en esa foto.
 */
export function FilesTimelineRow({ day, files, patientId, expanded, onToggle, onOpenFile, dateLabel, helpId }: FilesTimelineRowProps) {
  const t = useTranslations('PatientFiles.timeline');
  const images = files.filter((f) => f.kind === 'image').length;
  const pdfs = files.filter((f) => f.kind === 'pdf').length;
  const others = files.length - images - pdfs;
  const parts = [
    images ? t('images', { count: images }) : null,
    pdfs ? t('pdfs', { count: pdfs }) : null,
    others ? t('others', { count: others }) : null,
  ].filter(Boolean).join(', ');
  const uploaders = Array.from(new Set(files.map((f) => f.uploadedByName).filter(Boolean)));
  const thumbs = expanded ? files : files.slice(0, COLLAPSED_THUMBS);
  const hidden = files.length - thumbs.length;

  const thumb = (f: PatientFile, size: string) => (
    <button
      key={f.key}
      type="button"
      onClick={(e) => { e.stopPropagation(); onOpenFile(f.key); }}
      title={f.name}
      className={cn('relative shrink-0 overflow-hidden rounded-md border bg-muted transition-transform hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', size)}
    >
      <FileThumb file={f} patientId={patientId} />
    </button>
  );

  return (
    <div className={cn('border-b border-l-2 border-l-transparent transition-colors last:border-b-0', expanded && 'bg-muted/30')} data-files-day={day}>
      <div data-help-id={helpId} className="flex cursor-pointer items-start gap-2 px-2.5 py-2 transition-colors hover:bg-muted/50" onClick={onToggle}>
        <button type="button" aria-expanded={expanded} className="flex min-w-0 flex-1 items-start gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-background bg-card shadow-sm">
            <Images className="h-3 w-3 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary" className="bg-sky-100 px-1.5 py-0 text-xs leading-relaxed text-sky-700 dark:bg-sky-950/40 dark:text-sky-400">
                {t('badge')}
              </Badge>
              <span className="text-xs font-medium text-foreground">{dateLabel}</span>
              <span className="text-xs text-muted-foreground">· {parts}</span>
            </div>
            {uploaders.length > 0 && <p className="mt-0.5 truncate text-xs text-muted-foreground">{t('uploadedBy', { names: uploaders.join(', ') })}</p>}
          </div>
        </button>
        <ChevronDown aria-hidden className={cn('mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200', expanded && 'rotate-180')} />
      </div>
      <div className={cn('pb-2.5 pl-[38px] pr-2.5', expanded ? 'grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2' : 'flex gap-1.5')}>
        {expanded
          ? files.map((f) => (
              <div key={f.key} className="min-w-0 space-y-1">
                {thumb(f, 'aspect-square w-full')}
                <p className="truncate text-[11px] font-medium" title={f.name}>{f.name}</p>
                <p className="text-[10px] tabular-nums text-muted-foreground">{f.uploadedAt.slice(11, 16)}</p>
              </div>
            ))
          : (
            <>
              {thumbs.map((f) => thumb(f, 'h-11 w-11'))}
              {hidden > 0 && (
                <button type="button" onClick={onToggle} className="grid h-11 w-11 shrink-0 place-items-center rounded-md border bg-muted text-xs font-semibold text-muted-foreground hover:bg-muted/70">
                  +{hidden}
                </button>
              )}
            </>
          )}
      </div>
    </div>
  );
}
