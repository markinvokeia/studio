'use client';

import * as React from 'react';
import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

import { LabMoveButtons, LabSaveErrorAlert, moveItem, useLabSaveError, useReportDirty } from './lab-catalog-panel';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { labStageTree } from '@/lib/lab-catalog';
import { cn } from '@/lib/utils';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { saveLabCatalog } from '@/services/lab-requests';

import type { LabCatalog, LabProductionStage, LabStageSaveNode } from '@/lib/types';

interface DraftStage {
  /** Identifica la fila también antes de guardarla. */
  key: string;
  id?: number;
  updated_at?: string;
  name: string;
  is_active: boolean;
  children: DraftStage[];
}

const toDraft = (stage: LabProductionStage, children: DraftStage[]): DraftStage => ({
  key: `id-${stage.id}`, id: stage.id, updated_at: stage.updated_at, name: stage.name, is_active: stage.is_active, children,
});

const toNode = (stage: DraftStage): LabStageSaveNode => ({
  ...(stage.id != null ? { id: stage.id, updated_at: stage.updated_at } : {}), name: stage.name.trim(), is_active: stage.is_active,
});

type Issue = 'emptyName' | 'duplicateName';

function findIssue(stages: DraftStage[]): Issue | null {
  if (stages.some((s) => !s.name.trim())) return 'emptyName';
  if (new Set(stages.map((s) => s.name.trim().toLowerCase())).size !== stages.length) return 'duplicateName';
  return stages.map((s) => findIssue(s.children)).find(Boolean) ?? null;
}

interface LabProductionStagesProps {
  catalog: LabCatalog;
  onSaved: () => Promise<void>;
  onReload: () => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
}

/**
 * Etapas del taller, en el orden en que pasa un trabajo, con sus subetapas. Se guardan todas juntas.
 * El tiempo de cada una no va acá: depende del producto.
 */
export function LabProductionStages({ catalog, onSaved, onReload, onDirtyChange }: LabProductionStagesProps) {
  const t = useTranslations('LabCatalogPage.stages');
  const tPage = useTranslations('LabCatalogPage');
  const { toast } = useToast();
  const { error, report, clear } = useLabSaveError();
  const newKeyRef = React.useRef(0);

  // La página lo vuelve a montar después de guardar o descartar.
  const [initial] = React.useState(() => labStageTree(catalog.production_stages).map((s) => toDraft(s, s.children.map((c) => toDraft(c, [])))));
  const [stages, setStages] = React.useState(initial);

  const isDirty = JSON.stringify(stages) !== JSON.stringify(initial);
  const issue = findIssue(stages);
  useReportDirty(isDirty, onDirtyChange);

  const save = useAsyncAction(
    () => {
      clear();
      return saveLabCatalog('stages', { stages: stages.map((s) => ({ ...toNode(s), children: s.children.map(toNode) })) }, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    },
    {
      onSuccess: async () => {
        toast({ title: t('saved') });
        await onSaved();
      },
      onError: report,
      showErrorToast: false,
    },
  );
  const busy = save.isPending;

  const products = catalog.families.flatMap((f) => f.products);
  const newStage = (): DraftStage => {
    newKeyRef.current += 1;
    return { key: `new-${newKeyRef.current}`, name: '', is_active: true, children: [] };
  };
  const patch = (index: number, next: Partial<DraftStage>) => setStages(stages.map((s, i) => (i === index ? { ...s, ...next } : s)));

  const row = (stage: DraftStage, index: number, siblings: DraftStage[], update: (next: DraftStage[]) => void, parentActive: boolean) => {
    const name = stage.name || t('newName');
    const used = stage.id != null ? products.filter((p) => p.stages.some((s) => s.stage_id === stage.id)).length : 0;
    const change = (next: Partial<DraftStage>) => update(siblings.map((s, i) => (i === index ? { ...s, ...next } : s)));
    return (
      <div className="flex flex-wrap items-center gap-2 py-2">
        <LabMoveButtons name={name} isFirst={index === 0} isLast={index === siblings.length - 1} onMove={(offset) => update(moveItem(siblings, index, offset))} disabled={busy} />
        <Input
          value={stage.name}
          onChange={(e) => change({ name: e.target.value })}
          placeholder={t('namePlaceholder')}
          aria-label={t('name')}
          aria-invalid={!stage.name.trim() || undefined}
          autoFocus={stage.id == null}
          maxLength={120}
          disabled={busy}
          className={cn('h-9 min-w-[10rem] flex-1', (!stage.is_active || !parentActive) && 'text-muted-foreground line-through')}
        />
        <span className="w-28 text-right text-xs text-muted-foreground">{stage.id != null && t('usedBy', { count: used })}</span>
        {stage.id == null ? (
          <Button type="button" variant="ghost" size="icon" className="h-8 w-11 text-destructive hover:text-destructive" aria-label={t('remove', { name })} title={t('remove', { name })} onClick={() => update(siblings.filter((_, i) => i !== index))} disabled={busy}>
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : (
          <Switch
            checked={stage.is_active && parentActive}
            // Desactivar una etapa desactiva también sus subetapas.
            onCheckedChange={(on) => change({ is_active: on, ...(on ? {} : { children: stage.children.map((c) => ({ ...c, is_active: false })) }) })}
            disabled={busy || !parentActive}
            aria-label={tPage('activeNamed', { name })}
          />
        )}
      </div>
    );
  };

  return (
    <div className="w-full max-w-3xl space-y-4 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" className="gap-1.5" data-help-id="lab-catalog.stages.btn.add-stage" onClick={() => setStages([...stages, newStage()])} disabled={busy}>
          <Plus className="h-4 w-4" />{t('add')}
        </Button>
        <div className="flex gap-2">
          {isDirty && (
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => { clear(); setStages(initial); }} disabled={busy}>
              <RotateCcw className="h-4 w-4" />{t('discard')}
            </Button>
          )}
          <Button type="button" size="sm" className="gap-1.5" data-help-id="lab-catalog.stages.btn.save-stages" onClick={() => save.run()} loading={busy} disabled={!isDirty || issue !== null}>
            <Save className="h-4 w-4" />{tPage('save')}
          </Button>
        </div>
      </div>
      <LabSaveErrorAlert error={error} onReload={onReload} />
      {issue && <p role="alert" className="text-sm text-destructive">{t(`issues.${issue}`)}</p>}

      <ol data-help-id="lab-catalog.stages.section.stages" className="divide-y rounded-xl border bg-card px-3">
        {stages.map((stage, index) => (
          <li key={stage.key} className="py-1">
            {row(stage, index, stages, setStages, true)}
            <ol className="pl-6 sm:pl-10">
              {stage.children.map((child, i) => <li key={child.key}>{row(child, i, stage.children, (children) => patch(index, { children }), stage.is_active)}</li>)}
            </ol>
            {stage.is_active && (
              <Button type="button" variant="ghost" size="sm" className="ml-6 h-8 gap-1.5 text-muted-foreground sm:ml-10" onClick={() => patch(index, { children: [...stage.children, newStage()] })} disabled={busy}>
                <Plus className="h-3.5 w-3.5" />{t('addSubstage')}
              </Button>
            )}
          </li>
        ))}
        {stages.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">{t('empty')}</li>}
      </ol>
    </div>
  );
}
