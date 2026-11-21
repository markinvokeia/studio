'use client';

import * as React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { DiscountControl, DocumentTotals } from '@/components/ui/discount-control';
import { Input } from '@/components/ui/input';
import { SedeSelector } from '@/components/ui/sede-selector';
import { ServiceSelector } from '@/components/ui/service-selector';
import { useDiscountSettings } from '@/hooks/useDiscountSettings';
import { computeDiscountAmount, computeGrossTotal, computeLineTotals, roundCurrency } from '@/lib/discounts';
import { cn } from '@/lib/utils';
import type { DiscountMode, Service } from '@/lib/types';
import { useCurrencySettings } from '@/hooks/useCurrencySettings';
import { formatMoney } from '@/lib/currency';
import { getClinicCurrency } from '@/stores/clinic-info-store';
import { useAuth } from '@/context/AuthContext';
import { useVoiceBridge } from '@/lib/voice/screen-bridge';
import { getPurchaseServices, getSalesServices } from '@/services/services';
import type { BillingItemsVoiceBridge } from '@/lib/types';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface EditableItem {
  tempId: string;
  service_id: string;
  service_name: string;
  unit_price: number;
  quantity: number;
  /** Importe NETO: ya lleva aplicado el descuento de la linea, si lo hay. */
  total: number;
  discount_mode?: DiscountMode | null;
  discount_value?: number | null;
}

interface StepItemsEditorProps {
  items: EditableItem[];
  onItemsChange: (items: EditableItem[]) => void;
  currency: string;
  onCurrencyChange: (currency: string) => void;
  sedeId: string;
  onSedeChange: (sedeId: string) => void;
  isSales?: boolean;
  /** Descuento sobre el total. Solo se usa con ambito 'total'. */
  documentDiscount?: { mode: DiscountMode | null; value: number | null };
  onDocumentDiscountChange?: (next: { mode: DiscountMode | null; value: number | null }) => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtCurrency(amount: number, currency?: string) {
  return formatMoney(amount, currency ?? getClinicCurrency());
}

function makeTempId() {
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

interface PriceInputProps {
  value: number;
  onValueChange: (value: string) => void;
  className?: string;
}

/**
 * Campo de precio que deja escribir decimales.
 *
 * Con un `type="number"` controlado directamente por el número, al tipear
 * "1250." el navegador entrega `value === ''` (número a medio escribir) y eso
 * se convertía en 0: el campo saltaba a "0" y lo siguiente quedaba "05". Acá se
 * guarda el texto tecleado y sólo se propaga cuando es un número completo; al
 * salir del campo se re-sincroniza con el importe de la línea (vacío ⇒ 0).
 */
function PriceInput({ value, onValueChange, className }: PriceInputProps) {
  const [draft, setDraft] = React.useState(String(value));
  const isEditingRef = React.useRef(false);

  // Cambios que llegan de afuera (p. ej. otra línea, reinicio) mientras no se edita.
  React.useEffect(() => {
    if (!isEditingRef.current) setDraft(String(value));
  }, [value]);

  return (
    <Input
      type="number"
      min={0}
      // `any`: las flechas suben de a 1 y se siguen aceptando centavos
      // (con step="1" el navegador marcaría 1250.50 como inválido).
      step="any"
      value={draft}
      onFocus={() => { isEditingRef.current = true; }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw !== '') onValueChange(raw);
      }}
      onBlur={(e) => {
        isEditingRef.current = false;
        const { value: raw, validity } = e.currentTarget;
        if (raw === '' && !validity.badInput) {
          // Borrado a mano: la línea queda en 0, como antes.
          onValueChange('0');
          setDraft('0');
          return;
        }
        // Texto incompleto o inválido: se vuelve al último importe válido.
        setDraft(String(value));
      }}
      className={className}
    />
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function StepItemsEditor({
  items,
  onItemsChange,
  currency,
  onCurrencyChange,
  sedeId,
  onSedeChange,
  isSales = true,
  documentDiscount,
  onDocumentDiscountChange,
}: StepItemsEditorProps) {
  const t = useTranslations('BillingWizard');
  const tSelectors = useTranslations('EntitySelectors');
  const [showSelector, setShowSelector] = React.useState(false);
  const discounts = useDiscountSettings();
  // Monedas que la clínica ofrece, más la del documento si se guardó en otra.
  const { optionsFor } = useCurrencySettings();
  const currencyOptions = optionsFor(currency);

  /**
   * Totales SIEMPRE derivados de precio x cantidad y del descuento aplicado;
   * nunca de `item.total`, que solo sirve para mostrar la linea.
   */
  const totals = React.useMemo(() => {
    let gross = 0;
    let lineDiscounts = 0;
    for (const item of items) {
      const lineGross = computeGrossTotal(item.unit_price, item.quantity);
      gross += lineGross;
      if (discounts.showLineDiscount) {
        lineDiscounts += computeDiscountAmount(lineGross, { mode: item.discount_mode, value: item.discount_value });
      }
    }
    const grossTotal = roundCurrency(gross);
    const netAfterLines = roundCurrency(grossTotal - roundCurrency(lineDiscounts));
    if (!discounts.showTotalDiscount) {
      return { grossTotal, discountAmount: roundCurrency(grossTotal - netAfterLines), total: netAfterLines };
    }
    const discountAmount = computeDiscountAmount(grossTotal, { mode: documentDiscount?.mode, value: documentDiscount?.value });
    return { grossTotal, discountAmount, total: roundCurrency(grossTotal - discountAmount) };
  }, [items, discounts.showLineDiscount, discounts.showTotalDiscount, documentDiscount]);


  /** Aplica o quita el descuento de una linea y deja su importe al dia. */
  const setLineDiscount = React.useCallback(
    (tempId: string, next: { mode: DiscountMode | null | undefined; value: number | null | undefined }) => {
      onItemsChange(items.map((item) => {
        if (item.tempId !== tempId) return item;
        const discount = { mode: next.mode ?? null, value: next.value ?? null };
        // Los campos de la línea se llaman discount_mode/discount_value: copiar
        // `discount` tal cual dejaba mode/value sueltos, la fila mostraba el neto
        // pero el pie y el guardado veían la línea sin descuento.
        return {
          ...item,
          discount_mode: discount.mode,
          discount_value: discount.value,
          total: computeLineTotals(item.unit_price, item.quantity, discount).total,
        };
      }));
    },
    [items, onItemsChange],
  );

  const handleServiceSelect = React.useCallback(
    (_serviceId: string, service?: Service) => {
      if (!service) return;
      // Sin descuento: se aplica a mano con el boton «Aplicar descuentos».
      const newItem: EditableItem = {
        tempId: makeTempId(),
        service_id: String(service.id),
        service_name: service.name,
        unit_price: Number(service.price || 0),
        quantity: 1,
        total: computeGrossTotal(service.price || 0, 1),
        discount_mode: null,
        discount_value: null,
      };
      onItemsChange([...items, newItem]);
      setShowSelector(false);
    },
    [items, onItemsChange],
  );

  const handleQuantityChange = React.useCallback(
    (tempId: string, value: string) => {
      const qty = Math.max(1, parseInt(value, 10) || 1);
      onItemsChange(
        items.map((item) =>
          item.tempId === tempId
            ? { ...item, quantity: qty, total: computeLineTotals(item.unit_price, qty, discounts.showLineDiscount ? { mode: item.discount_mode, value: item.discount_value } : null).total }
            : item,
        ),
      );
    },
    [items, onItemsChange, discounts.showLineDiscount],
  );

  const handlePriceChange = React.useCallback(
    (tempId: string, value: string) => {
      const price = Math.max(0, parseFloat(value) || 0);
      onItemsChange(
        items.map((item) =>
          item.tempId === tempId
            ? { ...item, unit_price: price, total: computeLineTotals(price, item.quantity, discounts.showLineDiscount ? { mode: item.discount_mode, value: item.discount_value } : null).total }
            : item,
        ),
      );
    },
    [items, onItemsChange, discounts.showLineDiscount],
  );

  const handleDelete = React.useCallback(
    (tempId: string) => {
      onItemsChange(items.filter((item) => item.tempId !== tempId));
    },
    [items, onItemsChange],
  );

  // Voz: agregar servicios, cantidad, precio, descuentos, quitar, moneda, sede y el total.
  const { sedes } = useAuth();
  const voice: BillingItemsVoiceBridge = {
    lines: items.map((i) => ({
      id: i.tempId, name: i.service_name, quantity: i.quantity, unitPrice: i.unit_price, total: i.total,
      discount: i.discount_mode && i.discount_value ? { mode: i.discount_mode, value: i.discount_value } : null,
    })),
    currency,
    currencies: currencyOptions,
    gross: totals.grossTotal,
    discountAmount: totals.discountAmount,
    total: totals.total,
    discounts: {
      scope: discounts.showLineDiscount ? 'line' : discounts.showTotalDiscount ? 'total' : null,
      canApply: discounts.canApply,
      maxPct: discounts.maxPct ?? null,
      document: documentDiscount ?? null,
    },
    sedes: (sedes ?? []).map((s) => ({ id: String(s.id), name: String(s.name ?? '') })),
    sedeId,
    searchServices: async (query) => {
      const res = isSales ? await getSalesServices({ search: query, limit: 10 }) : await getPurchaseServices({ search: query, limit: 10 });
      return res.items.map((sv) => ({ id: String(sv.id), name: sv.name, price: Number(sv.price || 0) }));
    },
    add: (service, options) => {
      const quantity = Math.max(1, Math.round(options?.quantity ?? 1));
      const price = options?.price ?? service.price;
      onItemsChange([...items, {
        tempId: makeTempId(), service_id: service.id, service_name: service.name, unit_price: price, quantity,
        total: computeGrossTotal(price, quantity), discount_mode: null, discount_value: null,
      }]);
      setShowSelector(false);
    },
    setQuantity: (id, quantity) => handleQuantityChange(id, String(quantity)),
    setPrice: (id, price) => handlePriceChange(id, String(price)),
    remove: (id) => handleDelete(id),
    setLineDiscount: (id, discount) => setLineDiscount(id, discount ?? { mode: null, value: null }),
    setDocumentDiscount: (discount) => onDocumentDiscountChange?.({ mode: discount?.mode ?? null, value: discount?.value ?? null }),
    setCurrency: onCurrencyChange,
    setSede: onSedeChange,
  };
  useVoiceBridge('billing.items', voice);

  return (
    <div className="space-y-4">
      {/* Currency + sede selectors */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-medium">{t('items.currency')}</span>
          <div className="flex rounded-md border overflow-hidden">
            {currencyOptions.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onCurrencyChange(c)}
                className={cn(
                  'px-3 py-1 text-xs font-medium transition-colors',
                  currency === c
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-medium">{t('items.sede')}</span>
          <SedeSelector
            value={sedeId}
            onValueChange={onSedeChange}
            className="h-7 w-48 text-xs"
            placeholder={tSelectors('searchSede')}
            triggerText={tSelectors('selectSede')}
          />
        </div>
      </div>

      {/* Items list */}
      {items.length > 0 ? (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            {t('items.title')}
          </p>

          {/* Column headers */}
          <div
            className={cn(
              'grid gap-2 px-3 py-1 text-xs font-medium text-muted-foreground max-sm:hidden',
              discounts.showLineDiscount
                ? 'grid-cols-[1fr_56px_88px_76px_auto_32px]'
                : 'grid-cols-[1fr_64px_96px_80px_32px]',
            )}
          >
            <span>{t('items.service')}</span>
            <span className="text-center">{t('items.quantity')}</span>
            <span className="text-center">{t('items.unitPrice')}</span>
            <span className="text-right">{t('items.total')}</span>
            {discounts.showLineDiscount && <span />}
            <span />
          </div>

          <div className="divide-y rounded-lg border overflow-hidden">
            {items.map((item) => (
              <div
                key={item.tempId}
                className={cn(
                  'grid gap-2 items-center px-3 py-2 bg-background',
                  discounts.showLineDiscount
                    ? 'grid-cols-[1fr_56px_88px_76px_auto_32px] max-sm:grid-cols-[56px_minmax(64px,1fr)_auto_auto_32px]'
                    : 'grid-cols-[1fr_64px_96px_80px_32px] max-sm:grid-cols-[64px_minmax(72px,1fr)_auto_32px]',
                )}
              >
                {/* Service name */}
                <span className="text-sm truncate min-w-0 max-sm:col-span-full">{item.service_name}</span>

                {/* Quantity */}
                <Input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => handleQuantityChange(item.tempId, e.target.value)}
                  className="h-7 text-sm text-center px-1 tabular-nums"
                />

                {/* Unit price */}
                <PriceInput
                  value={item.unit_price}
                  onValueChange={(raw) => handlePriceChange(item.tempId, raw)}
                  className="h-7 text-sm text-right px-1 tabular-nums"
                />

                {/* Row total */}
                <span className="text-sm font-medium text-right tabular-nums">
                  {fmtCurrency(item.total, currency)}
                </span>

                {/* Descuento, inline junto al total */}
                {discounts.showLineDiscount && (
                  <DiscountControl
                    mode={item.discount_mode}
                    value={item.discount_value}
                    base={computeGrossTotal(item.unit_price, item.quantity)}
                    currency={currency}
                    maxPct={discounts.maxPct}
                    defaultPct={discounts.defaultPct}
                    canApply={discounts.canApply}
                    inputStep="any"
                    onApply={(next) => setLineDiscount(item.tempId, next)}
                    onRemove={() => setLineDiscount(item.tempId, { mode: null, value: null })}
                  />
                )}

                {/* Delete */}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => handleDelete(item.tempId)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="sr-only">{t('items.delete')}</span>
                </Button>
              </div>
            ))}
          </div>

          {/* Grand total */}
          <div className="flex flex-col items-end gap-2 px-3 pt-2">
            {/* Con ambito de documento el campo se ofrece directo, en 0. */}
            {discounts.showTotalDiscount && onDocumentDiscountChange && (
              <DiscountControl
                mode={documentDiscount?.mode}
                value={documentDiscount?.value}
                base={totals.grossTotal}
                currency={currency}
                maxPct={discounts.maxPct}
                defaultPct={discounts.defaultPct}
                canApply={discounts.canApply}
                inputStep="any"
                onApply={(next) => onDocumentDiscountChange({ mode: next.mode ?? null, value: next.value ?? null })}
                onRemove={() => onDocumentDiscountChange({ mode: null, value: null })}
              />
            )}
            <DocumentTotals
              grossTotal={totals.grossTotal}
              discountAmount={totals.discountAmount}
              total={totals.total}
              currency={currency}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {t('items.empty')}
          </p>
        </div>
      )}

      {/* Add service */}
      <div className={cn('space-y-2')}>
        {showSelector ? (
          <div className="space-y-2">
            <ServiceSelector
              isSales={isSales}
              onValueChange={handleServiceSelect}
              placeholder={tSelectors('searchService')}
              triggerText={tSelectors('selectService')}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => setShowSelector(false)}
            >
              {t('actions.cancel')}
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowSelector(true)}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('items.add')}
          </Button>
        )}
      </div>
    </div>
  );
}
