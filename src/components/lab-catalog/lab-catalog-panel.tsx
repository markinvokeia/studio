'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, TriangleAlert, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

import { getErrorMessage } from '@/lib/error-utils';
import { isTimeoutError } from '@/services/api';

/** Piezas que comparten los editores del catálogo del laboratorio. */

export const LAB_CATALOG_SECTION = 'min-w-0 space-y-3 rounded-xl border bg-card p-3 sm:p-4';

export interface LabCatalogEditorProps {
  onClose: () => void;
  /** Guardado: la página recarga el catálogo y deja abierto lo que se guardó, o cierra si no se sabe cuál es (`null`). */
  onSaved: (id: number | null) => Promise<void>;
  /** Vuelve a leer el catálogo y descarta lo que se estaba editando. */
  onReload: () => Promise<void>;
  /** Hay cambios sin guardar. */
  onDirtyChange: (dirty: boolean) => void;
}

/** Avisa a la página si hay cambios; al cerrar el editor ya no los hay. */
export function useReportDirty(isDirty: boolean, onDirtyChange: (dirty: boolean) => void) {
  React.useEffect(() => { onDirtyChange(isDirty); }, [isDirty, onDirtyChange]);
  React.useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
}

export interface LabSaveError {
  message: string;
  /** Lo que está en pantalla quedó viejo (otra persona lo cambió) o no se sabe si se guardó. */
  isStale: boolean;
}

export function useLabSaveError() {
  const tCommon = useTranslations('Common');
  const [error, setError] = React.useState<LabSaveError | null>(null);
  const report = React.useCallback((e: unknown) => {
    const code = (e as { data?: { error_code?: string } })?.data?.error_code;
    const timeout = isTimeoutError(e);
    setError({
      message: timeout ? tCommon('timeoutError') : getErrorMessage(e) || tCommon('genericError'),
      isStale: timeout || code === 'LAB_CATALOG_CONFLICT' || code === 'LAB_CATALOG_NOT_FOUND',
    });
  }, [tCommon]);
  return { error, report, clear: React.useCallback(() => setError(null), []) };
}

export function LabSaveErrorAlert({ error, onReload }: { error: LabSaveError | null; onReload: () => Promise<void> }) {
  const t = useTranslations('LabCatalogPage');
  if (!error) return null;
  return (
    <Alert variant="destructive" className="py-2">
      <TriangleAlert className="h-4 w-4" />
      <AlertDescription className="flex flex-wrap items-center gap-2">
        <span>{error.message}</span>
        {error.isStale && <Button type="button" size="sm" variant="outline" onClick={() => { void onReload(); }}>{t('loadCurrent')}</Button>}
      </AlertDescription>
    </Alert>
  );
}

interface LabCatalogPanelProps {
  title: string;
  isActive: boolean;
  helpId: string;
  onClose: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  /** Pestañas, fijas bajo el título. */
  tabs?: React.ReactNode;
  /** Al cambiar, el contenido vuelve arriba. */
  scrollKey?: string;
  footer: React.ReactNode;
  children: React.ReactNode;
}

/** Marco del editor: título, contenido con scroll y pie fijo con las acciones. */
export function LabCatalogPanel({ title, isActive, helpId, onClose, onSubmit, tabs, scrollKey, footer, children }: LabCatalogPanelProps) {
  const t = useTranslations('LabCatalogPage');
  const bodyRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [scrollKey]);
  return (
    <Card data-help-id={helpId} className="flex h-full flex-col border-0 shadow-none [container-type:inline-size] lg:border lg:shadow-sm">
      <header className="flex flex-none items-center gap-2 border-b px-4 py-3">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h2>
        {!isActive && <Badge variant="outline">{t('inactive')}</Badge>}
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive" aria-label={t('close')} onClick={onClose}>
          <X className="h-5 w-5" />
        </Button>
      </header>
      {tabs}
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <div ref={bodyRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">{children}</div>
        <footer className="flex-none space-y-2 border-t p-3">{footer}</footer>
      </form>
    </Card>
  );
}

interface LabMoveButtonsProps {
  name: string;
  isFirst: boolean;
  isLast: boolean;
  onMove: (offset: -1 | 1) => void;
  disabled?: boolean;
}

export function LabMoveButtons({ name, isFirst, isLast, onMove, disabled }: LabMoveButtonsProps) {
  const t = useTranslations('LabCatalogPage');
  return (
    <div className="flex flex-none">
      <Button type="button" variant="ghost" size="icon" className="h-8 w-7 text-muted-foreground" aria-label={t('moveUp', { name })} title={t('moveUp', { name })} disabled={disabled || isFirst} onClick={() => onMove(-1)}>
        <ArrowUp className="h-4 w-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" className="h-8 w-7 text-muted-foreground" aria-label={t('moveDown', { name })} title={t('moveDown', { name })} disabled={disabled || isLast} onClick={() => onMove(1)}>
        <ArrowDown className="h-4 w-4" />
      </Button>
    </div>
  );
}

/** El mismo arreglo con un elemento corrido un lugar. */
export function moveItem<T>(items: T[], index: number, offset: -1 | 1): T[] {
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(index + offset, 0, item);
  return next;
}
