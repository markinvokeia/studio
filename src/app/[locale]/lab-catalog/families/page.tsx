'use client';

import * as React from 'react';
import { FolderTree } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { LabCatalogLoad, LabCatalogView } from '@/components/lab-catalog/lab-catalog-view';
import { LabFamiliesList } from '@/components/lab-catalog/lab-families-list';
import { useLabCatalog } from '@/components/lab-catalog/use-lab-catalog';

/** Familias: el primer nivel del catálogo, agrupan los productos. */
export default function LabFamiliesPage() {
  const t = useTranslations('LabCatalogPage.families');
  const { catalog, isLoading, isRefreshing, loadError, refresh, guard } = useLabCatalog();

  return (
    <LabCatalogView icon={FolderTree} title={t('title')} description={t('hint')} guard={guard}>
      <LabCatalogLoad isLoading={isLoading} isRefreshing={isRefreshing} loadError={loadError} onRetry={refresh}>
        <section data-help-id="lab-catalog.families.section.families" className="max-w-3xl rounded-xl border bg-card p-3 sm:p-4">
          <LabFamiliesList families={catalog.families} onChanged={refresh} onDirtyChange={guard.setDirty} />
        </section>
      </LabCatalogLoad>
    </LabCatalogView>
  );
}
