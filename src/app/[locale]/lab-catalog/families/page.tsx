'use client';

import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { FolderTree } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { createSelectColumn } from '@/components/ui/table-select-column';

import { LabCatalogView } from '@/components/lab-catalog/lab-catalog-view';
import { LabFamilyEditor } from '@/components/lab-catalog/lab-family-editor';
import { LAB_CATALOG_NEW, matchesLabStatus, useLabCatalog, type LabCatalogStatus } from '@/components/lab-catalog/use-lab-catalog';

import { useViewportNarrow } from '@/hooks/use-viewport-narrow';

import type { LabProductFamily } from '@/lib/types';

/** Familias: el primer nivel del catálogo, agrupan los productos. */
export default function LabFamiliesPage() {
  const t = useTranslations('LabCatalogPage');
  const isViewportNarrow = useViewportNarrow();
  const { catalog, guard, selectedId, select, editorKey, tableProps, editorProps } = useLabCatalog();
  const [status, setStatus] = React.useState<LabCatalogStatus>('active');

  const columns = React.useMemo<ColumnDef<LabProductFamily>[]>(() => [
    createSelectColumn<LabProductFamily>(),
    {
      accessorKey: 'name',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('levels.family')} />,
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium">{row.original.name}</span>
          {!row.original.is_active && <Badge variant="outline">{t('inactive')}</Badge>}
        </div>
      ),
    },
    {
      id: 'count',
      accessorFn: (row) => row.products.length,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('families.count')} />,
    },
    {
      id: 'products',
      accessorFn: (row) => row.products.map((p) => p.name).join(', '),
      header: () => t('products.title'),
      enableSorting: false,
      cell: ({ getValue }) => <span className="line-clamp-2 max-w-[44rem] text-sm text-muted-foreground" title={getValue<string>()}>{getValue<string>() || '—'}</span>,
    },
  ], [t]);

  const family = catalog.families.find((f) => String(f.id) === selectedId);
  const isOpen = !!family || selectedId === LAB_CATALOG_NEW;

  return (
    <LabCatalogView
      icon={FolderTree}
      title={t('families.title')}
      description={t('families.hint')}
      guard={guard}
      isEditorOpen={isOpen}
      onBack={() => select(null)}
      editor={<LabFamilyEditor key={`${selectedId}-${editorKey}`} family={family ?? null} {...editorProps} />}
    >
      <DataTable
        {...tableProps}
        isNarrow={isOpen || isViewportNarrow}
        filterOptions={(['active', 'inactive'] as const).map((value) => ({ value, label: t(`status.${value}`) }))}
        filterValue={status}
        onFilterChange={(value) => { if (value) setStatus(value as LabCatalogStatus); }}
        columns={columns}
        data={catalog.families.filter((f) => matchesLabStatus(f.is_active, status))}
        filterColumnId="name"
        filterPlaceholder={t('families.search')}
        createButtonLabel={t('families.newPlaceholder')}
        columnTranslations={{ name: t('levels.family'), count: t('families.count'), products: t('products.title') }}
        renderCard={(row, isSelected) => (
          <DataCard
            title={row.name}
            badge={row.is_active ? undefined : <Badge variant="outline">{t('inactive')}</Badge>}
            subtitle={t('families.products', { count: row.products.length })}
            isSelected={isSelected}
            showArrow
          />
        )}
      />
    </LabCatalogView>
  );
}
