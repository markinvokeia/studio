'use client';

import * as React from 'react';
import { ClipboardList, GitFork, ListChecks, Paperclip, ReceiptText, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { VerticalTabStrip } from '@/components/ui/vertical-tab-strip';

import { LabCatalogPanel, LabSaveErrorAlert, type LabCatalogEditorProps } from './lab-catalog-panel';
import { LabProductFields } from './lab-product-fields';
import { LAB_PRODUCT_SECTIONS, useLabProductForm, type LabProductSection } from './use-lab-product-form';

import type { LabCatalog, LabProduct } from '@/lib/types';

const SECTION_ICONS: Record<LabProductSection, LucideIcon> = {
  data: ClipboardList,
  specifications: SlidersHorizontal,
  stages: ListChecks,
  subproducts: GitFork,
  requirements: Paperclip,
  billing: ReceiptText,
};

interface LabProductEditorProps extends LabCatalogEditorProps {
  catalog: LabCatalog;
  product: LabProduct;
  familyId: number;
  /** La pestaña la guarda la página: se conserva al guardar y al pasar a otro producto. */
  section: LabProductSection;
  onSectionChange: (section: LabProductSection) => void;
  onManageFamilies: () => void;
}

/** Detalle de un producto maestro, en pestañas. «Guardar» guarda lo de todas. */
export function LabProductEditor({ catalog, product, familyId, section, onSectionChange, onManageFamilies, onClose, onSaved, onReload, onDirtyChange }: LabProductEditorProps) {
  const t = useTranslations('LabCatalogPage.product');
  const tPage = useTranslations('LabCatalogPage');
  const { form, submit, busy, isDirty, error, invalidSections } = useLabProductForm({
    catalog, product, familyId, onSaved, onDirtyChange, onInvalidSection: onSectionChange,
  });

  return (
    <Form {...form}>
      <LabCatalogPanel
        title={product.name}
        isActive={product.is_active}
        helpId="lab-catalog.products.section.product"
        onClose={onClose}
        onSubmit={submit}
        tabs={(
          <VerticalTabStrip
            tabs={LAB_PRODUCT_SECTIONS.map((id) => ({ id, icon: SECTION_ICONS[id], label: t(`tabs.${id}`), hasError: invalidSections.includes(id) }))}
            activeTabId={section}
            onTabClick={(tab) => onSectionChange(tab.id as LabProductSection)}
          />
        )}
        scrollKey={section}
        footer={(
          <>
            <LabSaveErrorAlert error={error} onReload={onReload} />
            <div className="flex justify-end">
              <Button type="submit" data-help-id="lab-catalog.products.btn.save-product" loading={busy} disabled={!isDirty}>{tPage('save')}</Button>
            </div>
          </>
        )}
      >
        <LabProductFields form={form} catalog={catalog} product={product} familyId={familyId} busy={busy} section={section} onManageFamilies={onManageFamilies} />
      </LabCatalogPanel>
    </Form>
  );
}
