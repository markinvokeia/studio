'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { useDebounce } from '@/hooks/use-debounce';
import { formatMoney } from '@/lib/currency';
import { isAbortError } from '@/services/api';
import { searchLabArticles } from '@/services/lab-requests';

import type { LabArticleOption } from '@/lib/types';

interface LabArticleSearchProps {
  label: string;
  onPick: (article: LabArticleOption) => void;
  disabled?: boolean;
  /** En el catálogo ayuda a distinguir artículos con nombres parecidos. */
  showPrice?: boolean;
}

/** Buscador de artículos de FacturApp; primero los del laboratorio. */
export function LabArticleSearch({ label, onPick, disabled, showPrice }: LabArticleSearchProps) {
  const t = useTranslations('LabRequestsPage.articles');
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [results, setResults] = React.useState<LabArticleOption[]>([]);
  const [state, setState] = React.useState<'loading' | 'ready' | 'error'>('loading');
  const debounced = useDebounce(search, 300);

  React.useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setState('loading');
    searchLabArticles(debounced.trim(), { signal: controller.signal })
      .then((rows) => { setResults(rows); setState('ready'); })
      .catch((e) => { if (!isAbortError(e)) setState('error'); });
    return () => controller.abort();
  }, [open, debounced]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" disabled={disabled}>
          <Plus className="h-3 w-3" />
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(26rem,calc(100vw-2rem))] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={search} onValueChange={setSearch} placeholder={t('search')} />
          <CommandList>
            {state === 'loading' && results.length === 0 && <p className="p-3 text-center text-sm text-muted-foreground">{t('loading')}</p>}
            {state === 'error' && <p className="p-3 text-center text-sm text-destructive">{t('searchError')}</p>}
            {state === 'ready' && results.length === 0 && <p className="p-3 text-center text-sm text-muted-foreground">{t('empty')}</p>}
            {state !== 'error' && (
              <CommandGroup>
                {results.map((a) => (
                  <CommandItem key={a.id} value={String(a.id)} onSelect={() => { onPick(a); setOpen(false); setSearch(''); }}>
                    <span className="min-w-0 flex-1"><span className="font-mono text-xs">{a.code}</span> {a.name}</span>
                    {showPrice && <span className="ml-2 shrink-0 text-xs tabular-nums text-muted-foreground">{formatMoney(a.price, a.currency)}</span>}
                    {a.is_lab && <Badge variant="secondary" className="ml-2 text-[10px]">{t('lab')}</Badge>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
