'use client';

import * as React from 'react';
import { ListChecks } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { LabCatalogLoad, LabCatalogView } from '@/components/lab-catalog/lab-catalog-view';
import { LabProductionStages } from '@/components/lab-catalog/lab-production-stages';
import { useLabCatalog } from '@/components/lab-catalog/use-lab-catalog';

/** Etapas por las que pasa un trabajo en el taller, con sus subetapas. */
export default function LabProductionStagesPage() {
  const t = useTranslations('LabCatalogPage.stages');
  const { catalog, isLoading, isRefreshing, loadError, refresh, guard, editorKey, editorProps } = useLabCatalog();

  return (
    <LabCatalogView icon={ListChecks} title={t('title')} description={t('hint')} guard={guard}>
      <LabCatalogLoad isLoading={isLoading} isRefreshing={isRefreshing} loadError={loadError} onRetry={refresh}>
        <LabProductionStages key={editorKey} catalog={catalog} onSaved={editorProps.onReload} onReload={editorProps.onReload} onDirtyChange={guard.setDirty} />
      </LabCatalogLoad>
    </LabCatalogView>
  );
}
