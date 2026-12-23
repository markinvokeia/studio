'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

import { LAB_CATALOG_SECTION, LabCatalogPanel, LabMoveButtons, LabSaveErrorAlert, moveItem, useLabSaveError, useReportDirty, type LabCatalogEditorProps } from './lab-catalog-panel';
import { useLabDurationText } from './lab-duration';
import { SwitchRow } from './lab-product-fields';
import { LabProductList } from './lab-product-list';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { useToast } from '@/hooks/use-toast';
import { labStageNode, labStageTree, toLabStagesPayload } from '@/lib/lab-catalog';
import { cn } from '@/lib/utils';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { saveLabCatalog } from '@/services/lab-requests';

import type { LabCatalog, LabStagesSavePayload } from '@/lib/types';

function stageSchema(t: ReturnType<typeof useTranslations>) {
  const name = z.string().trim().min(1, t('validation.name')).max(120, t('validation.nameLong'));
  return z.object({
    name,
    is_active: z.boolean(),
    children: z.array(z.object({
      /** Identifica la fila también antes de guardarla. */
      key: z.string(),
      id: z.number().optional(),
      updated_at: z.string().optional(),
      name,
      is_active: z.boolean(),
    })).superRefine((children, ctx) => {
      children.forEach((child, i) => {
        const same = child.name.trim().toLowerCase();
        if (same && children.some((c, j) => j < i && c.name.trim().toLowerCase() === same)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [i, 'name'], message: t('validation.nameRepeated') });
        }
      });
    }),
  });
}
type StageFormValues = z.infer<ReturnType<typeof stageSchema>>;

interface LabStageEditorProps extends LabCatalogEditorProps {
  catalog: LabCatalog;
  /** null = etapa nueva: va al final del recorrido. */
  stageId: number | null;
}

/** Alta y edición de una etapa del taller y sus subetapas. El tiempo no va acá: depende del producto. */
export function LabStageEditor({ catalog, stageId, onClose, onSaved, onReload, onDirtyChange }: LabStageEditorProps) {
  const t = useTranslations('LabCatalogPage.stages');
  const tPage = useTranslations('LabCatalogPage');
  const durationText = useLabDurationText();
  const { toast } = useToast();
  const onInvalid = useInvalidSubmitToast();
  const { error, report, clear } = useLabSaveError();
  const newKeyRef = React.useRef(0);
  // Se guardan todas juntas, con la versión que se empezó a editar: si alguien cambió algo, el servidor avisa.
  const [tree] = React.useState(() => labStageTree(catalog.production_stages));
  const stage = tree.find((s) => s.id === stageId);

  const schema = React.useMemo(() => stageSchema(t), [t]);
  const form = useForm<StageFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: stage?.name ?? '',
      is_active: stage?.is_active ?? true,
      children: (stage?.children ?? []).map((c) => ({ key: `id-${c.id}`, id: c.id, updated_at: c.updated_at, name: c.name, is_active: c.is_active })),
    },
  });
  const { errors, isDirty, isSubmitted } = form.formState;
  useReportDirty(isDirty, onDirtyChange);

  const save = useAsyncAction(
    (values: StageFormValues) => {
      clear();
      const edited: LabStagesSavePayload['stages'][number] = {
        ...(stage ? { id: stage.id, updated_at: stage.updated_at } : {}),
        name: values.name,
        is_active: values.is_active,
        children: values.children.map(labStageNode),
      };
      const { stages } = toLabStagesPayload(tree);
      return saveLabCatalog('stages', { stages: stage ? stages.map((s) => (s.id === stage.id ? edited : s)) : [...stages, edited] }, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    },
    {
      onSuccess: async () => {
        toast({ title: t(stage ? 'saved' : 'created') });
        await onSaved(stage?.id ?? null);
      },
      onError: report,
      showErrorToast: false,
    },
  );
  const busy = save.isPending;

  const isActive = form.watch('is_active');
  const children = form.watch('children');
  const setChildren = (next: StageFormValues['children']) => form.setValue('children', next, { shouldDirty: true, shouldValidate: isSubmitted });
  const patchChild = (index: number, patch: Partial<StageFormValues['children'][number]>) => setChildren(children.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const addChild = () => {
    newKeyRef.current += 1;
    setChildren([...children, { key: `new-${newKeyRef.current}`, name: '', is_active: true }]);
  };

  const products = catalog.families.flatMap((f) => f.products).flatMap((product) => {
    const own = product.stages.find((s) => s.stage_id === stageId);
    return own ? [{ product, detail: own.standard_minutes != null ? durationText(own.standard_minutes) : tPage('duration.undefined') }] : [];
  });

  return (
    <Form {...form}>
      <LabCatalogPanel
        title={stage?.name ?? t('newName')}
        isActive={stage?.is_active ?? true}
        helpId="lab-catalog.stages.section.stage"
        onClose={onClose}
        onSubmit={form.handleSubmit((values) => save.run(values), onInvalid)}
        footer={(
          <>
            <LabSaveErrorAlert error={error} onReload={onReload} />
            <div className="flex justify-end">
              <Button type="submit" data-help-id="lab-catalog.stages.btn.save-stage" loading={busy} disabled={!isDirty}>{tPage('save')}</Button>
            </div>
          </>
        )}
      >
        <section className={LAB_CATALOG_SECTION}>
          <FormField control={form.control} name="name" render={({ field }) => (
            <FormItem className="mb-0 px-0">
              <FormLabel>{t('name')}</FormLabel>
              <FormControl><Input {...field} maxLength={120} autoFocus={!stage} disabled={busy} /></FormControl>
              {!stage && <p className="text-xs text-muted-foreground">{t('newHint')}</p>}
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="is_active" render={({ field }) => (
            <SwitchRow
              label={t('active')}
              hint={t('activeHint')}
              checked={field.value}
              // Desactivar una etapa desactiva también sus subetapas.
              onChange={(on) => { field.onChange(on); if (!on) setChildren(children.map((c) => ({ ...c, is_active: false }))); }}
              disabled={busy}
            />
          )} />
        </section>

        <section data-help-id="lab-catalog.stages.section.substages" className={LAB_CATALOG_SECTION}>
          <div>
            <h3 className="text-sm font-semibold">{t('substages')}</h3>
            <p className="text-xs text-muted-foreground">{t('substagesHint')}</p>
          </div>
          {children.length > 0 && (
            <ol className="space-y-2">
              {children.map((child, index) => {
                const message = errors.children?.[index]?.name?.message;
                const name = child.name || t('substageN', { n: index + 1 });
                return (
                  <li key={child.key}>
                    <div className="flex items-center gap-2">
                      <LabMoveButtons name={name} isFirst={index === 0} isLast={index === children.length - 1} onMove={(offset) => setChildren(moveItem(children, index, offset))} disabled={busy} />
                      <Input
                        value={child.name}
                        onChange={(e) => patchChild(index, { name: e.target.value })}
                        aria-label={t('substageN', { n: index + 1 })}
                        aria-invalid={!!message || undefined}
                        autoFocus={child.id == null && child.name === ''}
                        maxLength={120}
                        disabled={busy}
                        className={cn('h-9 min-w-0 flex-1', !child.is_active && 'text-muted-foreground line-through', message && 'border-destructive')}
                      />
                      {child.id == null ? (
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-11 text-destructive hover:text-destructive" aria-label={t('remove', { name })} title={t('remove', { name })} onClick={() => setChildren(children.filter((_, i) => i !== index))} disabled={busy}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Switch checked={child.is_active} onCheckedChange={(on) => patchChild(index, { is_active: on })} aria-label={tPage('activeNamed', { name })} disabled={busy || !isActive} />
                      )}
                    </div>
                    {message && <p className="mt-1 text-xs text-destructive">{message}</p>}
                  </li>
                );
              })}
            </ol>
          )}
          {isActive && (
            <Button type="button" variant="outline" size="sm" className="gap-1.5" data-help-id="lab-catalog.stages.btn.add-substage" onClick={addChild} disabled={busy}>
              <Plus className="h-4 w-4" />{t('addSubstage')}
            </Button>
          )}
        </section>

        {stage && <LabProductList title={t('productsTitle')} empty={t('unused')} items={products} />}
      </LabCatalogPanel>
    </Form>
  );
}
