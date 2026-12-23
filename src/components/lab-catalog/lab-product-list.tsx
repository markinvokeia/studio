'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';

import { LAB_CATALOG_SECTION } from './lab-catalog-panel';

import { cn } from '@/lib/utils';

import type { LabProduct } from '@/lib/types';

interface LabProductListProps {
  title: string;
  /** Texto cuando no hay ninguno. */
  empty: string;
  /** `detail`: dato del producto a la derecha. */
  items: { product: LabProduct; detail?: React.ReactNode }[];
}

/** Productos relacionados con lo que se está editando. Solo lectura. */
export function LabProductList({ title, empty, items }: LabProductListProps) {
  const t = useTranslations('LabCatalogPage');
  return (
    <section className={LAB_CATALOG_SECTION}>
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {items.length > 0 && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{items.length}</span>}
      </div>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : (
        <ul className="divide-y text-sm">
          {items.map(({ product, detail }) => (
            <li key={product.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
              <span className={cn('min-w-0 flex-1 break-words', !product.is_active && 'text-muted-foreground')}>{product.name}</span>
              {!product.is_active && <Badge variant="outline">{t('inactive')}</Badge>}
              {detail != null && <span className="shrink-0 text-xs text-muted-foreground">{detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
