'use client';

import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { FolderTree, Hourglass, Package, ReceiptText, Timer } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { createSelectColumn } from '@/components/ui/table-select-column';

import { LabCatalogView } from '@/components/lab-catalog/lab-catalog-view';
import { useLabDurationText } from '@/components/lab-catalog/lab-duration';
import { LabFamiliesDialog } from '@/components/lab-catalog/lab-families-dialog';
import { LabProductEditor } from '@/components/lab-catalog/lab-product-editor';
import { LabProductWizard } from '@/components/lab-catalog/lab-product-wizard';
import { LAB_CATALOG_NEW, matchesLabStatus, useLabCatalog, type LabCatalogStatus } from '@/components/lab-catalog/use-lab-catalog';
import type { LabProductSection } from '@/components/lab-catalog/use-lab-product-form';
import { LabQuickFilter, LabToolbarSelect } from '@/components/lab-requests/lab-table-toolbar';

import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { labBillingNeedsReview } from '@/lib/lab-billing';
import { labProductLevels, labStageSummary, MINUTES_PER_HOUR, type LabStageSummary } from '@/lib/lab-catalog';

import type { LabProduct } from '@/lib/types';

const ALL = '__all__';

type QuickFilter = 'noStages' | 'noTurnaround' | 'billing' | null;

interface ProductRow {
  id: number;
  name: string;
  family: string;
  familyId: number;
  product: LabProduct;
  subproducts: string[];
  specifications: string[];
  stages: LabStageSummary;
}

/** Productos de Imagen Lab: qué fabrica el taller, con sus subproductos, especificaciones, etapas y tiempos. */
export default function LabProductsPage() {
  const t = useTranslations('LabCatalogPage');
  const isViewportNarrow = useViewportNarrow();
  const durationText = useLabDurationText();
  const { catalog, refresh, guard, selectedId, select, editorKey, tableProps, editorProps } = useLabCatalog();

  const [section, setSection] = React.useState<LabProductSection>('data');
  const [familiesOpen, setFamiliesOpen] = React.useState(false);
  const [family, setFamily] = React.useState(ALL);
  const [status, setStatus] = React.useState<LabCatalogStatus>('active');
  const [quick, setQuick] = React.useState<QuickFilter>(null);

  const rows = React.useMemo<ProductRow[]>(() => catalog.families.flatMap((f) => f.products.map((product) => ({
    id: product.id,
    name: product.name,
    family: f.name,
    familyId: f.id,
    product,
    ...labProductLevels(product.attributes, product.subproducts, catalog.attributes),
    stages: labStageSummary(product.stages, catalog.production_stages),
  }))), [catalog]);

  const scoped = rows.filter((r) => matchesLabStatus(r.product.is_active, status) && (family === ALL || String(r.familyId) === family));
  const missing = {
    noStages: scoped.filter((r) => r.stages.count === 0),
    noTurnaround: scoped.filter((r) => r.product.standard_turnaround_hours == null),
    billing: scoped.filter((r) => labBillingNeedsReview(r.product.articles)),
  };
  const visibleRows = quick ? missing[quick] : scoped;

  const stagesText = React.useCallback((s: LabStageSummary) => {
    if (s.count === 0) return t('stagesNone');
    return [
      s.minutes > 0 ? durationText(s.minutes) : null,
      s.undefinedCount > 0 ? t('stagesUndefined', { count: s.undefinedCount }) : null,
    ].filter(Boolean).join(' · ');
  }, [t, durationText]);
  const turnaroundText = React.useCallback((p: LabProduct) => {
    if (p.standard_turnaround_hours == null) return t('noTurnaround');
    const text = durationText(p.standard_turnaround_hours * MINUTES_PER_HOUR);
    return p.turnaround_business_hours ? t('turnaroundBusiness', { duration: text }) : text;
  }, [t, durationText]);

  const productColumns = React.useMemo<ColumnDef<ProductRow>[]>(() => [
    createSelectColumn<ProductRow>(),
    {
      accessorKey: 'name',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('levels.product')} />,
      cell: ({ row }) => (
        <div className="flex max-w-[20rem] flex-wrap items-center gap-1.5">
          <span className="font-medium">{row.original.name}</span>
          {!row.original.product.is_active && <Badge variant="outline">{t('inactive')}</Badge>}
        </div>
      ),
    },
    { accessorKey: 'family', header: ({ column }) => <DataTableColumnHeader column={column} title={t('levels.family')} /> },
    {
      id: 'subproducts',
      accessorFn: (row) => row.subproducts.length,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('levels.subproducts')} />,
      cell: ({ row }) => (row.original.subproducts.length > 0
        ? <span title={row.original.subproducts.join('\n')}>{row.original.subproducts.length}</span>
        : <span className="text-muted-foreground">—</span>),
    },
    {
      id: 'specifications',
      accessorFn: (row) => row.specifications.join(', '),
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('levels.specifications')} />,
      cell: ({ row }) => <span className="block max-w-[16rem] text-sm text-muted-foreground">{row.original.specifications.join(', ') || '—'}</span>,
    },
    {
      id: 'stages',
      accessorFn: (row) => row.stages.minutes,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.stages')} />,
      cell: ({ row }) => <span className={row.original.stages.count === 0 ? 'text-muted-foreground' : undefined}>{stagesText(row.original.stages)}</span>,
    },
    {
      id: 'turnaround',
      accessorFn: (row) => row.product.standard_turnaround_hours ?? -1,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.turnaround')} />,
      cell: ({ row }) => <span className={row.original.product.standard_turnaround_hours == null ? 'text-muted-foreground' : undefined}>{turnaroundText(row.original.product)}</span>,
    },
  ], [t, stagesText, turnaroundText]);

  const row = rows.find((r) => String(r.id) === selectedId);
  const isOpen = !!row;
  const manageFamilies = () => setFamiliesOpen(true);

  return (
    <>
      <LabCatalogView
        icon={Package}
        title={t('products.title')}
        description={t('products.description')}
        guard={guard}
        isEditorOpen={isOpen}
        onBack={() => select(null)}
        editor={row && (
          <LabProductEditor
            key={`${selectedId}-${editorKey}`}
            catalog={catalog}
            product={row.product}
            familyId={row.familyId}
            section={section}
            onSectionChange={setSection}
            onManageFamilies={manageFamilies}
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
          columns={productColumns}
          data={visibleRows}
          filterColumnId="name"
          filterPlaceholder={t('searchProducts')}
          createButtonLabel={t('product.new')}
          toolbarCompactBelow={1000}
          columnTranslations={{
            name: t('levels.product'), family: t('levels.family'), subproducts: t('levels.subproducts'), specifications: t('levels.specifications'),
            stages: t('columns.stages'), turnaround: t('columns.turnaround'),
          }}
          extraButtons={(
            <>
              <LabToolbarSelect
                data-help-id="lab-catalog.products.filter.family"
                icon={FolderTree}
                label={t('levels.family')}
                value={family}
                options={[{ value: ALL, label: t('allFamilies') }, ...catalog.families.map((f) => ({ value: String(f.id), label: f.name }))]}
                onChange={setFamily}
              />
              <LabQuickFilter data-help-id="lab-catalog.products.filter.no-stages" icon={Timer} label={t('stagesNone')} count={missing.noStages.length} active={quick === 'noStages'} onToggle={() => setQuick((q) => (q === 'noStages' ? null : 'noStages'))} />
              <LabQuickFilter data-help-id="lab-catalog.products.filter.no-turnaround" icon={Hourglass} label={t('noTurnaround')} count={missing.noTurnaround.length} active={quick === 'noTurnaround'} onToggle={() => setQuick((q) => (q === 'noTurnaround' ? null : 'noTurnaround'))} />
              <LabQuickFilter data-help-id="lab-catalog.products.filter.billing" icon={ReceiptText} label={t('billing.review')} count={missing.billing.length} active={quick === 'billing'} onToggle={() => setQuick((q) => (q === 'billing' ? null : 'billing'))} />
            </>
          )}
          renderCard={(row, isSelected) => (
            <DataCard
              title={row.name}
              badge={row.product.is_active ? undefined : <Badge variant="outline">{t('inactive')}</Badge>}
              subtitle={[row.family, stagesText(row.stages)].join(' · ')}
              isSelected={isSelected}
              showArrow
            />
          )}
        />
      </LabCatalogView>
      {selectedId === LAB_CATALOG_NEW && (
        <LabProductWizard
          catalog={catalog}
          familyId={family !== ALL ? Number(family) : null}
          // El modal ya preguntó si se descarta lo cargado.
          onClose={() => { guard.setDirty(false); select(null); }}
          onSaved={async (id) => { setSection('data'); await editorProps.onSaved(id); }}
          onReload={refresh}
          onDirtyChange={editorProps.onDirtyChange}
          onManageFamilies={manageFamilies}
        />
      )}
      <LabFamiliesDialog open={familiesOpen} onOpenChange={setFamiliesOpen} families={catalog.families} onChanged={refresh} />
    </>
  );
}
