'use client';

import * as React from 'react';
import { Check, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

import { useHelpScope } from '@/components/help/help-scope';

import { LabSaveErrorAlert, useLabSaveError, useReportDirty } from './lab-catalog-panel';

import { useKeyedAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { composeHelpId } from '@/lib/help/help-id';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { saveLabCatalog } from '@/services/lab-requests';

import type { LabFamilySavePayload, LabProductFamily } from '@/lib/types';

const NEW = 'new';

interface LabFamiliesListProps {
  families: LabProductFamily[];
  /** Vuelve a leer el catálogo. */
  onChanged: () => Promise<void>;
  /** Hay nombres escritos y sin guardar. */
  onDirtyChange: (dirty: boolean) => void;
  /** Se está guardando alguna. */
  onPendingChange?: (pending: boolean) => void;
}

/** Familias de productos: agregar, renombrar y desactivar. Cada fila se guarda por separado. */
export function LabFamiliesList({ families, onChanged, onDirtyChange, onPendingChange }: LabFamiliesListProps) {
  const t = useTranslations('LabCatalogPage.families');
  const tPage = useTranslations('LabCatalogPage');
  const helpScope = useHelpScope();
  const { toast } = useToast();
  const { error, report, clear } = useLabSaveError();
  /** Nombres editados y sin guardar, por id. */
  const [names, setNames] = React.useState<Record<string, string>>({});

  const save = useKeyedAsyncAction(
    async (key: string, payload: LabFamilySavePayload) => {
      clear();
      await saveLabCatalog('family', payload, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
      return key;
    },
    {
      onSuccess: async (key) => {
        toast({ title: t('saved') });
        await onChanged();
        setNames(({ [key]: _saved, ...rest }) => rest);
      },
      onError: report,
      showErrorToast: false,
    },
  );
  const isDirty = Object.entries(names).some(([key, name]) => name.trim() !== (families.find((f) => String(f.id) === key)?.name ?? ''));
  useReportDirty(isDirty, onDirtyChange);
  const { hasPending } = save;
  React.useEffect(() => { onPendingChange?.(hasPending); }, [hasPending, onPendingChange]);

  const reload = async () => { await onChanged(); clear(); };

  return (
    <div className="space-y-3">
      <LabSaveErrorAlert error={error} onReload={reload} />
      <ul className="space-y-2">
        {families.map((family) => {
          const key = String(family.id);
          const name = names[key] ?? family.name;
          const pending = save.isPending(key);
          const base = { id: family.id, updated_at: family.updated_at };
          return (
            <li key={family.id}>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => { e.preventDefault(); if (name.trim() && name.trim() !== family.name) void save.run(key, key, { ...base, name: name.trim(), is_active: family.is_active }); }}
              >
                <Input value={name} onChange={(e) => setNames((prev) => ({ ...prev, [key]: e.target.value }))} aria-label={t('name')} maxLength={120} disabled={pending} className="h-9 min-w-0 flex-1" />
                {name.trim() !== family.name && (
                  <Button type="submit" size="icon" className="h-9 w-9" aria-label={tPage('save')} title={tPage('save')} loading={pending} disabled={!name.trim()}><Check className="h-4 w-4" /></Button>
                )}
                <span className="w-24 text-right text-xs text-muted-foreground">{t('products', { count: family.products.length })}</span>
                <Switch
                  checked={family.is_active}
                  onCheckedChange={(on) => { void save.run(key, key, { ...base, name: family.name, is_active: on }); }}
                  disabled={pending}
                  aria-label={tPage('activeNamed', { name: family.name })}
                />
              </form>
            </li>
          );
        })}
      </ul>
      <form
        className="flex items-center gap-2 border-t pt-3"
        onSubmit={(e) => { e.preventDefault(); const name = names[NEW]?.trim(); if (name) void save.run(NEW, NEW, { name, is_active: true }); }}
      >
        <Input value={names[NEW] ?? ''} onChange={(e) => setNames((prev) => ({ ...prev, [NEW]: e.target.value }))} placeholder={t('newPlaceholder')} aria-label={t('newPlaceholder')} maxLength={120} disabled={save.isPending(NEW)} className="h-9 min-w-0 flex-1" />
        <Button type="submit" size="sm" className="h-9 gap-1.5" data-help-id={composeHelpId(helpScope, 'btn', 'add-family')} loading={save.isPending(NEW)} disabled={!names[NEW]?.trim()}><Plus className="h-4 w-4" />{t('add')}</Button>
      </form>
    </div>
  );
}
