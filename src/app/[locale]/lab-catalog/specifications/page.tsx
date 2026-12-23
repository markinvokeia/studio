'use client';

import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { createSelectColumn } from '@/components/ui/table-select-column';

import { LabAttributeEditor } from '@/components/lab-catalog/lab-attribute-editor';
import { LabCatalogView } from '@/components/lab-catalog/lab-catalog-view';
import { LAB_CATALOG_NEW, matchesLabStatus, useLabCatalog, type LabCatalogStatus } from '@/components/lab-catalog/use-lab-catalog';

import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { labAllowedOptions, labProductsUsing } from '@/lib/lab-catalog';

import type { LabCatalogAttribute } from '@/lib/types';

/** Especificaciones que se piden en los pedidos (maxilar, grosor, corte…) y sus opciones. Las comparten todos los productos. */
export default function LabSpecificationsPage() {
  const t = useTranslations('LabCatalogPage');
  const isViewportNarrow = useViewportNarrow();
  const { catalog, guard, selectedId, select, editorKey, tableProps, editorProps } = useLabCatalog();
  const [status, setStatus] = React.useState<LabCatalogStatus>('active');

  const attributeColumns = React.useMemo<ColumnDef<LabCatalogAttribute>[]>(() => [
    createSelectColumn<LabCatalogAttribute>(),
    {
      accessorKey: 'label',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('attribute.name')} />,
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium">{row.original.label}</span>
          {row.original.unit && <span className="text-xs text-muted-foreground">({row.original.unit})</span>}
          {!row.original.is_active && <Badge variant="outline">{t('inactive')}</Badge>}
        </div>
      ),
    },
    {
      accessorKey: 'input_type',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('attribute.type')} />,
      cell: ({ row }) => t(`attribute.types.${row.original.input_type}`),
    },
    {
      id: 'options',
      accessorFn: (row) => labAllowedOptions(row, null).map((o) => o.label).join(', '),
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('attribute.options')} />,
      cell: ({ getValue }) => <span className="block max-w-[26rem] text-sm text-muted-foreground">{getValue<string>() || '—'}</span>,
    },
    {
      id: 'products',
      accessorFn: (row) => labProductsUsing(catalog, row.id).length,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.products')} />,
    },
  ], [t, catalog]);

  const attribute = catalog.attributes.find((a) => String(a.id) === selectedId);
  const isOpen = !!attribute || selectedId === LAB_CATALOG_NEW;

  return (
    <LabCatalogView
      icon={SlidersHorizontal}
      title={t('specifications.title')}
      description={t('specifications.description')}
      guard={guard}
      isEditorOpen={isOpen}
      onBack={() => select(null)}
      editor={(
        <LabAttributeEditor
          key={`${selectedId}-${editorKey}`}
          attribute={attribute ?? null}
          usedBy={attribute ? labProductsUsing(catalog, attribute.id) : []}
          {...editorProps}
        />
      )}
    >
      <DataTable
        {...tableProps}
        isNarrow={isOpen || isViewportNarrow}
        filterOptions={(['active', 'inactive'] as const).map((value) => ({ value, label: t(`status.${value}`) }))}
        filterValue={status}
        onFilterChange={(value) => { if (value) setStatus(value as LabCatalogStatus); }}
        columns={attributeColumns}
        data={catalog.attributes.filter((a) => matchesLabStatus(a.is_active, status))}
        filterColumnId="label"
        filterPlaceholder={t('searchAttributes')}
        createButtonLabel={t('attribute.new')}
        columnTranslations={{ label: t('attribute.name'), input_type: t('attribute.type'), options: t('attribute.options'), products: t('columns.products') }}
        renderCard={(row, isSelected) => (
          <DataCard
            title={row.label}
            badge={row.is_active ? undefined : <Badge variant="outline">{t('inactive')}</Badge>}
            subtitle={labAllowedOptions(row, null).map((o) => o.label).join(', ') || t(`attribute.types.${row.input_type}`)}
            isSelected={isSelected}
            showArrow
          />
        )}
      />
    </LabCatalogView>
  );
}
