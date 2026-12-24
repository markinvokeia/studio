'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Activity, LayoutDashboard, ScanLine, Search, Smile, Sparkles } from 'lucide-react';

import { Input } from '@/components/ui/input';

import { useHelpScope } from '@/components/help/help-scope';
import { isValidTooth } from '@/components/users/dental-record/odontogram-catalog';
import { composeHelpId } from '@/lib/help/help-id';
import { cn } from '@/lib/utils';

import type { ViewerModule } from '@/lib/dental3d/clinical';
import type { ClinicalView } from './use-clinical-view';

const ICON: Record<ViewerModule, React.ElementType> = { summary: LayoutDashboard, models: ScanLine, odontogram: Smile, perio: Activity, aesthetic: Sparkles };
const ORDER: ViewerModule[] = ['summary', 'odontogram', 'perio', 'aesthetic', 'models'];

/** Módulos que la persona puede ver, en el orden de sus atajos (1, 2, 3…). */
export const visibleModules = (view: ClinicalView) => ORDER.filter((m) => m === 'summary' || m === 'models' || view.modules[m].canView);

export function ModuleSwitch({ view }: { view: ClinicalView }) {
  const t = useTranslations('Dental3d.clinical');
  const helpScope = useHelpScope();
  const modules = visibleModules(view);
  if (modules.length < 2) return null;
  return (
    <div className="flex rounded-lg border bg-muted/40 p-0.5" role="tablist" aria-label={t('modulesLabel')}
      data-help-id={composeHelpId(helpScope, 'section', 'dental3d-modules')}>
      {modules.map((m, i) => {
        const Icon = ICON[m];
        const active = view.module === m;
        return (
          <button key={m} type="button" role="tab" aria-selected={active} aria-label={t(`modules.${m}`)} onClick={() => view.setModule(m)} title={`${t(`modules.${m}`)} (${i + 1})`}
            data-help-id={composeHelpId(helpScope, 'tab', `dental3d-${m}`)}
            className={cn('flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active && 'bg-background text-primary shadow-sm')}>
            <Icon className="h-3.5 w-3.5" /><span className="hidden md:inline">{t(`modules.${m}`)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Ir a un diente escribiendo su número: con dos cifras válidas ya lo elige. */
export const ToothSearch = React.forwardRef<HTMLInputElement, { onSelect: (fdi: number) => void }>(function ToothSearch({ onSelect }, ref) {
  const t = useTranslations('Dental3d.clinical');
  const helpScope = useHelpScope();
  const [value, setValue] = React.useState('');
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
      <Input ref={ref} value={value} inputMode="numeric" maxLength={2} placeholder={t('search.placeholder')} aria-label={t('search.label')} title={t('search.hint')}
        className="h-8 w-24 pl-7 text-xs" data-help-id={composeHelpId(helpScope, 'field', 'dental3d-tooth-search')}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, '');
          setValue(next);
          if (next.length === 2 && isValidTooth(Number(next))) { onSelect(Number(next)); setValue(''); e.target.blur(); }
        }} />
    </div>
  );
});
