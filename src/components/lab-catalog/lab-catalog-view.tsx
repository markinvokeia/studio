'use client';

import * as React from 'react';
import { TriangleAlert, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { Skeleton } from '@/components/ui/skeleton';

import { TwoPanelLayout } from '@/components/layout/two-panel-layout';

import type { useLeaveGuard } from '@/hooks/use-leave-guard';

interface LabCatalogViewProps {
  icon: LucideIcon;
  title: string;
  description: string;
  guard: ReturnType<typeof useLeaveGuard>;
  /** Editor del registro abierto. */
  editor?: React.ReactNode;
  isEditorOpen?: boolean;
  onBack?: () => void;
  /** Acciones del encabezado. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/** Marco de las pantallas del catálogo del laboratorio: encabezado, lista, editor al lado y aviso de cambios sin guardar. */
export function LabCatalogView({ icon: Icon, title, description, guard, editor, isEditorOpen = false, onBack, actions, children }: LabCatalogViewProps) {
  const t = useTranslations('LabCatalogPage.discard');
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <TwoPanelLayout
        minLeftSize={20}
        leftPanelDefaultSize={45}
        rightPanelDefaultSize={55}
        isRightPanelOpen={isEditorOpen}
        onBack={onBack}
        leftPanel={(
          <Card className="flex h-full flex-col border-0 shadow-none lg:border lg:shadow-sm">
            <CardHeader className="flex-none p-4">
              <div className="flex items-start gap-3">
                <div className="header-icon-circle mt-0.5"><Icon className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-lg">{title}</CardTitle>
                  <CardDescription className="text-xs">{description}</CardDescription>
                </div>
                {actions}
              </div>
            </CardHeader>
            <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card p-4 pt-0">{children}</CardContent>
          </Card>
        )}
        rightPanel={isEditorOpen ? editor : null}
      />
      <ConfirmActionDialog
        open={guard.isAsking}
        onOpenChange={(open) => { if (!open) guard.stay(); }}
        title={t('title')}
        description={t('description')}
        cancelLabel={t('cancel')}
        confirmLabel={t('confirm')}
        onConfirm={guard.discard}
        isPending={false}
      />
    </div>
  );
}

interface LabCatalogLoadProps {
  isLoading: boolean;
  isRefreshing: boolean;
  loadError: string | null;
  onRetry: () => void;
  children: React.ReactNode;
}

/** Contenido de las pantallas sin tabla. Con la carga fallida no se muestra una lista vacía: parecería que no hay nada. */
export function LabCatalogLoad({ isLoading, isRefreshing, loadError, onRetry, children }: LabCatalogLoadProps) {
  const t = useTranslations('LabCatalogPage');
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-1">
      {isLoading ? <Skeleton className="h-80 w-full rounded-xl" />
        : loadError ? (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertDescription className="flex flex-wrap items-center gap-3">
              <span>{loadError}</span>
              <Button size="sm" variant="outline" onClick={onRetry} loading={isRefreshing}>{t('retry')}</Button>
            </AlertDescription>
          </Alert>
        ) : children}
    </div>
  );
}
