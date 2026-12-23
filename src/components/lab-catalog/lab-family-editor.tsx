'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

import { LAB_CATALOG_SECTION, LabCatalogPanel, LabSaveErrorAlert, useLabSaveError, useReportDirty, type LabCatalogEditorProps } from './lab-catalog-panel';
import { SwitchRow } from './lab-product-fields';
import { LabProductList } from './lab-product-list';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { useToast } from '@/hooks/use-toast';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { saveLabCatalog } from '@/services/lab-requests';

import type { LabProductFamily } from '@/lib/types';

const familySchema = (t: ReturnType<typeof useTranslations>) => z.object({
  name: z.string().trim().min(1, t('validation.name')).max(120, t('validation.nameLong')),
  is_active: z.boolean(),
});
type FamilyFormValues = z.infer<ReturnType<typeof familySchema>>;

interface LabFamilyEditorProps extends LabCatalogEditorProps {
  /** null = familia nueva. */
  family: LabProductFamily | null;
}

/** Alta y edición de una familia, con los productos que agrupa. */
export function LabFamilyEditor({ family: current, onClose, onSaved, onReload, onDirtyChange }: LabFamilyEditorProps) {
  const t = useTranslations('LabCatalogPage.families');
  const tPage = useTranslations('LabCatalogPage');
  const { toast } = useToast();
  const onInvalid = useInvalidSubmitToast();
  const { error, report, clear } = useLabSaveError();
  // La versión que se empezó a editar: si la lista se actualiza en el medio, el servidor avisa del conflicto.
  const [family] = React.useState(current);

  const schema = React.useMemo(() => familySchema(t), [t]);
  const form = useForm<FamilyFormValues>({ resolver: zodResolver(schema), defaultValues: { name: family?.name ?? '', is_active: family?.is_active ?? true } });
  const { isDirty } = form.formState;
  useReportDirty(isDirty, onDirtyChange);

  const save = useAsyncAction(
    (values: FamilyFormValues) => {
      clear();
      return saveLabCatalog('family', { ...(family ? { id: family.id, updated_at: family.updated_at } : {}), ...values }, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    },
    {
      onSuccess: async (id) => {
        toast({ title: t(family ? 'saved' : 'created') });
        await onSaved(id ?? null);
      },
      onError: report,
      showErrorToast: false,
    },
  );
  const busy = save.isPending;

  return (
    <Form {...form}>
      <LabCatalogPanel
        title={family?.name ?? t('newTitle')}
        isActive={family?.is_active ?? true}
        helpId="lab-catalog.families.section.family"
        onClose={onClose}
        onSubmit={form.handleSubmit((values) => save.run(values), onInvalid)}
        footer={(
          <>
            <LabSaveErrorAlert error={error} onReload={onReload} />
            <div className="flex justify-end">
              <Button type="submit" data-help-id="lab-catalog.families.btn.save-family" loading={busy} disabled={!isDirty}>{tPage('save')}</Button>
            </div>
          </>
        )}
      >
        <section className={LAB_CATALOG_SECTION}>
          <FormField control={form.control} name="name" render={({ field }) => (
            <FormItem className="mb-0 px-0">
              <FormLabel>{t('name')}</FormLabel>
              <FormControl><Input {...field} maxLength={120} autoFocus={!family} disabled={busy} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="is_active" render={({ field }) => (
            <SwitchRow label={t('active')} hint={t('activeHint')} checked={field.value} onChange={field.onChange} disabled={busy} />
          )} />
        </section>
        {family && (
          <LabProductList
            title={t('productsTitle')}
            empty={t('noProducts')}
            items={(current ?? family).products.map((product) => ({ product }))}
          />
        )}
      </LabCatalogPanel>
    </Form>
  );
}
