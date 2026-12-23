'use client';

import * as React from 'react';
import { ListChecks, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { LabSaveErrorAlert, useLabSaveError } from '@/components/lab-catalog/lab-catalog-panel';
import { LabCatalogLoad, LabCatalogView } from '@/components/lab-catalog/lab-catalog-view';
import { LabStageEditor } from '@/components/lab-catalog/lab-stage-editor';
import { LabStageRoute } from '@/components/lab-catalog/lab-stage-route';
import { LAB_CATALOG_NEW, useLabCatalog } from '@/components/lab-catalog/use-lab-catalog';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { labStageTree, toLabStagesPayload, type LabStageNode } from '@/lib/lab-catalog';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { saveLabCatalog } from '@/services/lab-requests';

/** Etapas por las que pasa un trabajo en el taller, con sus subetapas. */
export default function LabProductionStagesPage() {
  const t = useTranslations('LabCatalogPage.stages');
  const { toast } = useToast();
  const { catalog, isLoading, isRefreshing, loadError, refresh, guard, selectedId, select, editorKey, editorProps } = useLabCatalog();
  const { error, report, clear } = useLabSaveError();
  /** El orden nuevo mientras se guarda. */
  const [moved, setMoved] = React.useState<LabStageNode[] | null>(null);

  const reorder = useAsyncAction(
    (stages: LabStageNode[]) => {
      clear();
      setMoved(stages);
      return saveLabCatalog('stages', toLabStagesPayload(stages), { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    },
    {
      onSuccess: async () => {
        toast({ title: t('orderSaved') });
        await editorProps.onReload();
        setMoved(null);
      },
      onError: (e) => { report(e); setMoved(null); },
      showErrorToast: false,
    },
  );

  const products = catalog.families.flatMap((f) => f.products);
  const stage = catalog.production_stages.find((s) => String(s.id) === selectedId);
  const isOpen = !!stage || selectedId === LAB_CATALOG_NEW;

  return (
    <LabCatalogView
      icon={ListChecks}
      title={t('title')}
      description={t('hint')}
      guard={guard}
      isEditorOpen={isOpen}
      onBack={() => select(null)}
      actions={(
        <Button type="button" size="sm" className="h-9 shrink-0 gap-1.5 px-2.5 sm:px-3" title={t('add')} data-help-id="lab-catalog.stages.btn.add-stage" onClick={() => select(LAB_CATALOG_NEW)} disabled={isLoading || !!loadError || reorder.isPending}>
          <Plus className="h-4 w-4" /><span className="sr-only sm:not-sr-only">{t('add')}</span>
        </Button>
      )}
      editor={<LabStageEditor key={`${selectedId}-${editorKey}`} catalog={catalog} stageId={stage?.id ?? null} {...editorProps} />}
    >
      <LabCatalogLoad isLoading={isLoading} isRefreshing={isRefreshing} loadError={loadError} onRetry={refresh}>
        <div className="space-y-3">
          <LabSaveErrorAlert error={error} onReload={async () => { await editorProps.onReload(); clear(); }} />
          <LabStageRoute
            stages={moved ?? labStageTree(catalog.production_stages)}
            productCount={(id) => products.filter((p) => p.stages.some((s) => s.stage_id === id)).length}
            selectedId={selectedId}
            onSelect={select}
            // Con una etapa a medio editar, pregunta antes: el orden se guarda junto con todas.
            onReorder={(stages) => guard.leave(() => { void reorder.run(stages); })}
            disabled={reorder.isPending}
          />
        </div>
      </LabCatalogLoad>
    </LabCatalogView>
  );
}
