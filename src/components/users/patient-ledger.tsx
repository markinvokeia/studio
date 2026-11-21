'use client';

import * as React from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { addMonths, endOfMonth, format, parseISO, startOfMonth } from 'date-fns';
import { Banknote, Calendar, CalendarClock, Check, ChevronDown, CreditCard, FileMinus, FileText, Hash, History, Info, Link2, ListChecks, Loader2, MapPin, Pencil, Plus, Printer, Receipt, RefreshCw, ScrollText, Search, Send, Stethoscope, StickyNote, Trash2, UserRound, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { AppliedDiscountNote, DiscountControl } from '@/components/ui/discount-control';
import { useDiscountSettings } from '@/hooks/useDiscountSettings';
import { composeHelpId } from '@/lib/help/help-id';
import { buildLineDiscountFields, computeGrossTotal, computeLineTotals, isDiscountWithinLimit } from '@/lib/discounts';
import type { DateRange } from 'react-day-picker';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogBody, DialogCancelButton, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DatePickerInput } from '@/components/ui/date-picker';
import { DoctorSelector } from '@/components/ui/doctor-selector';
import { SedeSelector } from '@/components/ui/sede-selector';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { FormattedNumberInput } from '@/components/ui/formatted-number-input';
import { Input } from '@/components/ui/input';
import { ServiceSelector } from '@/components/ui/service-selector';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ToothInputWithPicker } from '@/components/dental/teeth-picker';
import { DateRangePresets } from '@/components/reports/date-range-presets';
import { QuoteBillingDialog } from '@/components/sales/quotes/quote-billing-dialog';
import { SendDocumentEmailDialog, type EmailDocumentTarget } from '@/components/sales/send-document-email-dialog';
import { FinanceSortOrderToggle } from '@/components/users/finance-sort-order-toggle';
import { useHelpScope } from '@/components/help/help-scope';
import { SALES_PERMISSIONS } from '@/constants/permissions';
import { API_ROUTES } from '@/constants/routes';
import { useAuth } from '@/context/AuthContext';
import { useCashSessionValidation } from '@/hooks/use-cash-session-validation';
import { useClinicInfo } from '@/hooks/useClinicInfo';
import { useFinanceSortOrder } from '@/hooks/use-finance-sort-order';
import { useToast } from '@/hooks/use-toast';
import { usePermissions } from '@/hooks/usePermissions';
import { usePrintDocument } from '@/hooks/usePrintDocument';
import { buildPatientLedger, computeLedgerTotals, splitLedgerByRange, type LedgerRow, type LedgerRowStatus } from '@/lib/patient-ledger';
import type { CreditNote, Invoice, InvoiceItem, LedgerVoiceBridge, LedgerVoiceRow, Payment, PaymentMethod, Quote, QuoteItem } from '@/lib/types';
import { cn, formatDate, formatDisplayDate, preserveTimeIfToday, toLocalISOString } from '@/lib/utils';
import { api, isTimeoutError, REQUEST_TIMEOUT_MS } from '@/services/api';
import { fetchPatientLedgerData, type PatientLedgerData } from '@/services/patient-ledger-data';
import { currencySchema, currencySymbol, formatMoney } from '@/lib/currency';
import { useCurrencySettings } from '@/hooks/useCurrencySettings';
import { useVoiceScreen } from '@/hooks/use-voice-screen';
import { useVoiceBridge } from '@/lib/voice/screen-bridge';
import {
  allocationHasConversion,
  buildAllocationsPayload,
  distributeFifo as distributeAcrossInvoices,
  maxPayableAmount,
  pendingInPaymentCurrency,
  sortAllocatableInvoices,
  targetAmountFor,
  type CurrencyPair,
} from '@/lib/payment-conversion';
import { getClinicCurrency } from '@/stores/clinic-info-store';
import { useBillingChangeVersion } from '@/stores/billing-wizard-store';

/** Extra toast content when what was just created lands outside the currency on screen. */
type CreatedToastExtra = (landedIn: string[]) => { description?: string };

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Shared by the full and partial "Finalizado" credit allocations: spends `amount` out of
 * `credits` (oldest/first-listed first) against `row.invoiceId` via a credit-only
 * `INVOICE_PAYMENT` (no cash). Throws on a backend error; caller handles toasts/reload.
 */
async function postCreditAllocation(params: {
  userId: string;
  patientName?: string;
  patientEmail?: string;
  operator: unknown;
  row: LedgerRow;
  amount: number;
  credits: { source_id: string; type: string; currency: string; available_balance: string }[];
  sessionId?: string;
}): Promise<void> {
  const { userId, patientName, patientEmail, operator, row, amount, credits, sessionId } = params;
  let need = amount;
  const creditBreakdown: { source_id: string; amount: number; type: string; currency: string }[] = [];
  for (const c of credits) {
    if (need <= 0) break;
    const available = parseFloat(c.available_balance);
    const take = round2(Math.min(need, available));
    if (take <= 0) continue;
    creditBreakdown.push({ source_id: c.source_id, amount: take, type: c.type, currency: c.currency || row.currency });
    need = round2(need - take);
  }

  const res: any = await api.post(API_ROUTES.SALES.INVOICE_PAYMENT, {
    cash_session_id: sessionId,
    user: operator,
    client_user: { id: userId, name: patientName || '', email: patientEmail || '' },
    credit_payment: creditBreakdown,
    query: {
      invoice_id: parseInt(row.invoiceId!, 10),
      amount: 0,
      converted_amount: 0,
      total_paid: amount,
      payment_date: toLocalISOString(new Date()),
      method: 'Credit',
      status: 'completed',
      user_id: userId,
      is_sales: true,
      invoice_currency: row.currency,
      payment_currency: row.currency,
      exchange_rate: 1,
      notes: '',
      is_historical: false,
    },
  });
  if (res?.error && res?.code >= 400) throw new Error(res.message);
  if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
}

interface PatientLedgerProps {
  userId: string;
  /** Used to build `client_user` for the "Finalizado" credit-allocation payment. */
  patientName?: string;
  patientEmail?: string;
  refreshTrigger?: number;
  /** Kept for API compatibility with the tabs finance view; the unified ledger now
   *  creates documents inline from its floating action bar, so these are unused here. */
  onCreateQuote?: () => void;
  onCreateTreatment?: () => void;
  onCreatePayment?: () => void;
  /** Receives the on-screen snapshot (see `VisibleLedger`) so the host prints exactly the
   *  period being shown. It's optional because the tabs finance view has no ledger to
   *  snapshot — there the host gets `undefined` and prints the full statement. */
  onPrintSummary?: (visible?: VisibleLedger) => void;
  onViewStatement?: () => void;
  /** When true, the internal toolbar hides its Print/Refresh icons — used by the
   *  account-statement sheet, which surfaces them in its own header instead. */
  hideToolbarActions?: boolean;
  /** Controlled search term. When provided, the ledger filters by it and hides its own
   *  in-toolbar search box (the host renders the search UI itself, e.g. in a header). */
  searchTerm?: string;
  /** Controlled period filter. When `onDateRangeChange` is provided the ledger becomes
   *  controlled: it filters by `dateRange` and hides its own in-toolbar picker (the host
   *  renders the `DateRangePresets` itself, e.g. in a header). */
  dateRange?: DateRange | undefined;
  onDateRangeChange?: (range: DateRange | undefined) => void;
}

/** What's currently on screen — active date range + the per-currency rows exactly as
 *  displayed (opening-balance row included) — so a host can print a WYSIWYG copy
 *  instead of re-fetching and re-building the whole (unfiltered) ledger itself. */
export interface VisibleLedger {
  dateRange: DateRange | undefined;
  rowsByCurrency: Record<string, LedgerRow[]>;
}

/** Imperative handle so hosts (e.g. the account-statement sheet header) can trigger a
 *  reload without owning the ledger's data-loading state. */
export interface PatientLedgerHandle {
  refresh: () => void;
  getVisibleLedger: () => VisibleLedger;
}

/** Always two decimals (e.g. 25 → "25,00", 25.5 → "25,50"), thousands-separated. */
function fmtNumber2(amount: number, currency?: string): string {
  return formatMoney(amount, currency, { showSymbol: false, decimals: 2 });
}

/** Always renders a number — including "<symbol> 0,00" for a zero amount — so balances and
 *  Debe/Haber cells never show a dash. */
function fmtAmountZero(amount: number, currency: string) {
  return formatMoney(amount, currency, { decimals: 2 });
}

const STATUS_VARIANT: Record<LedgerRowStatus, 'secondary' | 'outline' | 'warning' | 'success' | 'destructive'> = {
  presupuestado: 'outline',
  facturado: 'secondary',
  parcial: 'warning',
  pagado: 'success',
  notaCredito: 'warning',
};

function RowKindIcon({ row }: { row: LedgerRow }) {
  if (row.kind === 'balance') {
    return <History className="h-4 w-4 shrink-0 text-muted-foreground" />;
  }
  if (row.kind === 'payment') {
    return <Banknote className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />;
  }
  if (row.status === 'notaCredito') {
    return <FileMinus className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />;
  }
  // Presupuesto icon for both unbilled presupuestos and invoices billed from a quote
  // (they carry `quoteDocNo`); standalone treatments (direct invoices) keep the receipt.
  if (row.status === 'presupuestado' || row.quoteDocNo) {
    return <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />;
  }
  return <Receipt className="h-4 w-4 shrink-0 text-foreground/70" />;
}

/**
 * The document-number line under a row's title. Quote-backed invoices show both the
 * originating presupuesto and the invoice ("Presupuesto: … | Factura: …"); everything
 * else shows its own single document number, labelled by kind.
 */
function docNumbersLabel(row: LedgerRow, t: (key: string) => string): string | null {
  if (row.kind === 'balance') return null;
  if (row.kind === 'payment') return row.docNo ? `${t('docLine.payment')}: ${row.docNo}` : null;
  if (row.status === 'notaCredito') return row.docNo ? `${t('docLine.creditNote')}: ${row.docNo}` : null;
  if (row.status === 'presupuestado') return row.docNo ? `${t('docLine.quote')}: ${row.docNo}` : null;
  if (row.quoteDocNo) return `${t('docLine.quote')}: ${row.quoteDocNo} | ${t('docLine.treatment')}: ${row.docNo || '—'}`;
  return row.docNo ? `${t('docLine.treatment')}: ${row.docNo}` : null;
}

/**
 * Odontosys-style color coding for the ledger cards: green for payments, red (+ a "P"
 * badge) for unbilled presupuestos, light amber for credit notes.
 */
function cardAccentClass(row: LedgerRow): string {
  if (row.kind === 'balance') {
    return 'bg-slate-100 border-slate-300 dark:bg-slate-900/40 dark:border-slate-700/60';
  }
  if (row.kind === 'payment') {
    return 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/25 dark:border-emerald-900/50';
  }
  if (row.status === 'notaCredito') {
    return 'bg-amber-50 border-amber-200 dark:bg-amber-950/25 dark:border-amber-900/50';
  }
  if (row.status === 'presupuestado') {
    return 'bg-rose-100 border-rose-300 dark:bg-rose-950/40 dark:border-rose-800/60';
  }
  return 'bg-muted/40 border-border';
}

/** Whether a row originated from a presupuesto — either an unbilled quote line, or an
 *  invoice billed from a quote (it carries `quoteDocNo`). Standalone treatments/invoices
 *  with no `quote_doc_no` are not "from a quote". */
function isFromQuote(row: LedgerRow): boolean {
  return row.status === 'presupuestado' || !!row.quoteDocNo || !!row.quoteId;
}

/** Small "P" marker on presupuesto cards — mirrors Odontosys' own presupuesto tag. */
function PresupuestoBadge() {
  return (
    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold leading-none text-white dark:bg-rose-500">
      P
    </span>
  );
}

/** The three states shown in the inline status control: "presupuesto" is an unconfirmed,
 *  unbilled quote line; "enCurso" is a quote confirmed AND billed (one step — confirming
 *  always bills immediately) whose invoice isn't paid yet; "finalizado" means that single
 *  invoice line has been paid in full (via an allocation against the patient's credit). */
type LedgerItemState = 'presupuesto' | 'enCurso' | 'finalizado';

function getLedgerItemState(row: LedgerRow): LedgerItemState {
  if (row.status === 'presupuestado') return 'presupuesto';
  if (row.status === 'pagado') return 'finalizado';
  return 'enCurso';
}

const STATUS_CONTROL_VARIANT: Record<LedgerItemState, 'destructive' | 'warning' | 'success'> = {
  presupuesto: 'destructive',
  enCurso: 'warning',
  finalizado: 'success',
};

/** Shared badge shape for every status pill so they're the same size whether or not the
 *  row has a state-change dropdown (payments/credit notes don't). */
const STATUS_BADGE_CLASS = 'flex h-6 w-full items-center justify-center gap-1 px-1.5 text-[10px]';

interface LedgerRowStatusControlProps {
  row: LedgerRow;
  /** Presupuesto → En curso: confirm the quote and bill it in one step. */
  canSetEnCurso: boolean;
  /** En curso → Finalizado: pay the invoice in full from the patient's available credit. */
  canSetFinalizado: boolean;
  /** Finalizado → En curso: undo the payment(s) that covered this invoice. */
  canRevertToEnCurso: boolean;
  /** En curso → Presupuesto: revert the invoice back to its (unbilled) quote — only
   *  possible when there's a quote behind it; standalone invoices delete instead, from
   *  the "…" menu. */
  canRevertToPresupuesto: boolean;
  busy: boolean;
  onSetEnCurso: (row: LedgerRow) => void;
  onSetFinalizado: (row: LedgerRow) => void;
  onRevertToEnCurso: (row: LedgerRow) => void;
  onRevertToPresupuesto: (row: LedgerRow) => void;
  t: (key: string) => string;
}

/**
 * Inline status pill: one control per row cycling Presupuesto → En curso → Finalizado
 * (and back one step at a time), replacing the separate "Confirm/Invoice/Pay/Revert"
 * menu entries. Only adjacent transitions are offered — jumping two steps at once (e.g.
 * Presupuesto straight to Finalizado) isn't exposed to keep each action's effect obvious.
 */
function LedgerRowStatusControl({ row, canSetEnCurso, canSetFinalizado, canRevertToEnCurso, canRevertToPresupuesto, busy, onSetEnCurso, onSetFinalizado, onRevertToEnCurso, onRevertToPresupuesto, t }: LedgerRowStatusControlProps) {
  const current = getLedgerItemState(row);
  const fromQuote = isFromQuote(row);
  const options: { key: LedgerItemState; enabled: boolean; onSelect: () => void }[] = [
    // A standalone treatment/invoice (no quote_doc_no) never offers "Presupuesto" — it
    // wasn't born from one, so it can't revert to one.
    ...(fromQuote ? [{
      key: 'presupuesto' as const,
      enabled: current === 'enCurso' && !!row.quoteId && canRevertToPresupuesto,
      onSelect: () => onRevertToPresupuesto(row),
    }] : []),
    {
      key: 'enCurso',
      enabled: (current === 'presupuesto' && canSetEnCurso) || (current === 'finalizado' && canRevertToEnCurso),
      onSelect: () => (current === 'presupuesto' ? onSetEnCurso(row) : onRevertToEnCurso(row)),
    },
    {
      key: 'finalizado',
      enabled: current === 'enCurso' && canSetFinalizado,
      onSelect: () => onSetFinalizado(row),
    },
  ];

  return (
    <div className="w-full" onClick={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Badge
            variant={STATUS_CONTROL_VARIANT[current]}
            className={cn(STATUS_BADGE_CLASS, 'cursor-pointer select-none', busy && 'pointer-events-none opacity-60')}
          >
            {t(`statusControl.${current}`)}
            <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
          </Badge>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {options.map((option) => (
            <DropdownMenuItem
              key={option.key}
              disabled={option.key === current || !option.enabled}
              onClick={option.onSelect}
            >
              {option.key === current ? <Check className="mr-2 h-4 w-4" /> : <span className="mr-2 inline-block h-4 w-4" />}
              {t(`statusControl.${option.key}`)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

const creditNoteSchema = z.object({
  quantity: z.coerce.number().int().min(1),
  unit_price: z.coerce.number().min(0),
  notes: z.string().optional(),
});
type CreditNoteFormValues = z.infer<typeof creditNoteSchema>;

const INVOICEABLE_QUOTE_STATUSES = ['accepted', 'confirmed'];
const CONFIRMABLE_QUOTE_STATUSES = ['draft', 'pending', 'sent'];

async function getPaymentMethods(): Promise<PaymentMethod[]> {
  try {
    const data = await api.get(API_ROUTES.CASHIER.PAYMENT_METHODS);
    const methodsData = Array.isArray(data) ? data : (data.payment_methods || data.data || []);
    return methodsData.map((m: any) => ({ ...m, id: String(m.id) }));
  } catch {
    return [];
  }
}

// ── Payment ↔ invoice allocation lookups ────────────────────────────────────
// Powers the small "linked documents" popover on payment/invoice rows: which
// treatments a payment covered, or which payment(s) covered a treatment.

/**
 * The payment document behind a ledger row. Direct payments and allocations come from
 * different tables, so their ids can collide: the type has to match too.
 */
function findRowPayment(payments: Payment[] | undefined, row: LedgerRow): Payment | undefined {
  const paymentId = row.sourcePaymentId ?? row.paymentId;
  return payments?.find((p) => p.id === paymentId && (p.transaction_type || 'direct_payment') === 'direct_payment');
}

/** A payment with conversion can't grow: the extra would be a leftover in its own currency. */
function conversionEditCeiling(payments: Payment[] | undefined, row: LedgerRow): number | undefined {
  const payment = findRowPayment(payments, row);
  if (!payment) return undefined;
  return row.conversion ? Math.abs(payment.source_amount ?? 0) : undefined;
}

/** One line in the allocations popover — deliberately thin, just enough to show and
 *  cross-reference against `LedgerRow.docNo` for the on-screen highlight. */
type LiteAllocation = {
  key: string;
  docNo: string;
  amount: number;
  currency: string;
  date: string;
};

/** For a payment: every invoice/treatment it was applied to, and how much. */
async function fetchPaymentAllocations(paymentId: string): Promise<LiteAllocation[]> {
  try {
    const data = await api.get(API_ROUTES.SALES.PAYMENT_ALLOCATIONS, { payment_id: paymentId });
    const raw: any[] = Array.isArray(data) ? data : (data.allocations || data.data || []);
    return raw
      .filter((a) => a && a.allocation_id != null)
      .map((a) => ({
        key: String(a.allocation_id),
        docNo: a.factura_doc_no || '',
        amount: Math.abs(parseFloat(a.monto_aplicado_a_factura || '0')),
        // `monto_aplicado_a_factura` is in the invoice's currency, not in the payment's.
        currency: a.moneda_factura || a.moneda_allocation || '',
        date: a.fecha_aplicacion || '',
      }));
  } catch {
    return [];
  }
}

/** For an invoice/treatment: every payment applied to it, and how much. */
async function fetchInvoicePaymentsList(invoiceId: string): Promise<LiteAllocation[]> {
  try {
    const data = await api.get(API_ROUTES.SALES.INVOICE_PAYMENTS, { invoice_id: invoiceId, is_sales: 'true' });
    const raw: any[] = Array.isArray(data) ? data : (data.payments || data.data || []);
    return raw
      // Empty responses come back as `[{ success: true }]`; skip those ack objects.
      .filter((p) =>
        p && typeof p === 'object' && p.status !== 'failed' &&
        (p.id != null || p.amount_applied != null || p.amount != null || p.doc_no || p.payment_doc_no)
      )
      .map((p) => ({
        key: String(p.transaction_id || p.id || `${invoiceId}-${p.payment_date || Math.random()}`),
        docNo: p.doc_no || String(p.transaction_doc_no || ''),
        amount: Math.abs(parseFloat(p.amount_applied ?? p.amount ?? '0')),
        // `amount_applied` is in the invoice's currency, not in the payment's.
        currency: p.invoice_currency || p.source_currency || '',
        date: p.payment_date || p.created_at || '',
      }));
  } catch {
    return [];
  }
}

/**
 * Small "linked documents" icon shown on payment rows (which treatments it paid) and on
 * billed treatment rows (which payment(s) covered it). Fetches lazily on first open and
 * caches per-row for the component's lifetime; while open, tells the parent which doc
 * numbers to highlight elsewhere in the visible ledger.
 */
function RowAllocationsPopover({
  row,
  invoiceDocNoById,
  serviceLabelByDocNo,
  onHighlight,
}: {
  row: LedgerRow;
  /** `invoiceId -> doc_no` lookup, needed to label the payment's own directly-linked invoice
   *  (it isn't returned by `PAYMENT_ALLOCATIONS`, see below). */
  invoiceDocNoById: Map<string, string>;
  /** `doc_no -> service name(s)` lookup — on a payment row, the popover lists what was paid
   *  for (service name), not the invoice's document number. */
  serviceLabelByDocNo: Map<string, string>;
  onHighlight: (docNos: Set<string> | null) => void;
}) {
  const t = useTranslations('PatientLedger');
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const cacheRef = React.useRef<LiteAllocation[] | null>(null);
  const [items, setItems] = React.useState<LiteAllocation[] | null>(null);

  const handleOpenChange = async (next: boolean) => {
    setOpen(next);
    if (!next) {
      onHighlight(null);
      return;
    }
    if (cacheRef.current) {
      setItems(cacheRef.current);
      onHighlight(new Set(cacheRef.current.map((a) => a.docNo).filter(Boolean)));
      return;
    }
    setLoading(true);
    let data: LiteAllocation[];
    if (row.kind === 'payment') {
      // `PAYMENT_ALLOCATIONS` only returns the *extra* invoices a split payment was spread
      // onto (via `invoice_allocations` at creation time) — the payment's own directly-paid
      // invoice (`row.invoiceId`, every row here being a `direct_payment`) never shows up
      // there, so it has to be prepended from the row itself.
      const extra = await fetchPaymentAllocations(row.sourcePaymentId ?? row.paymentId!);
      const direct: LiteAllocation[] = row.invoiceId
        ? [{
          key: `direct-${row.invoiceId}`,
          docNo: invoiceDocNoById.get(row.invoiceId) || '',
          amount: row.haber,
          currency: row.currency,
          date: row.date,
        }]
        : [];
      data = [...direct, ...extra];
    } else {
      data = await fetchInvoicePaymentsList(row.invoiceId!);
    }
    cacheRef.current = data;
    setItems(data);
    setLoading(false);
    onHighlight(new Set(data.map((a) => a.docNo).filter(Boolean)));
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          title={t(row.kind === 'payment' ? 'allocationsPopover.paidTreatments' : 'allocationsPopover.paidBy')}
          className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Link2 className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2.5" align="start" onClick={(e) => e.stopPropagation()}>
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">
          {t(row.kind === 'payment' ? 'allocationsPopover.paidTreatments' : 'allocationsPopover.paidBy')}
        </p>
        {loading ? (
          <div className="flex items-center gap-2 py-1 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />{t('allocationsPopover.loading')}
          </div>
        ) : !items || items.length === 0 ? (
          <p className="py-1 text-xs text-muted-foreground">{t('allocationsPopover.empty')}</p>
        ) : (
          <div className="space-y-1">
            {items.map((a) => (
              <div key={a.key} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">
                  {row.kind === 'payment' ? (a.docNo && serviceLabelByDocNo.get(a.docNo)) || `#${a.docNo || '—'}` : `#${a.docNo || '—'}`}
                </span>
                <span className="shrink-0 tabular-nums font-medium">{fmtAmountZero(a.amount, a.currency)}</span>
              </div>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

// ── Inline editor primitives ──────────────────────────────────────────────────

/** Green confirm (submit) + red circular cancel — shared by every inline editor. */
function EditorControls({ submitting, onCancel, disabled }: { submitting: boolean; onCancel: () => void; disabled?: boolean }) {
  const t = useTranslations('PatientLedger');
  return (
    <>
      <Button
        type="submit"
        size="icon"
        disabled={submitting || disabled}
        title={t('inline.confirm')}
        className="h-7 w-7 rounded-full bg-emerald-600 text-white hover:bg-emerald-700"
      >
        {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
      </Button>
      <Button
        type="button"
        size="icon"
        variant="outline"
        disabled={submitting}
        onClick={onCancel}
        title={t('inline.cancel')}
        className="h-7 w-7 rounded-full border-red-400 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </>
  );
}

/** Small leading icon that keeps an inline-editor field identifiable even after a chosen
 *  value replaces its placeholder. The wrapped control must leave room for it — add
 *  `pl-7` to that control's own className. */
function FieldIcon({ icon: Icon, children, className }: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Icon className="pointer-events-none absolute left-2 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      {children}
    </div>
  );
}

/** Tooth glyph for the "Pieza" field — lucide-react has no dental icon. */
function ToothIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M12 5.5c-1.5-1.6-3.3-2.3-5-2C4.6 4 3.3 6.2 3.6 9c.2 1.6.7 2.6 1 4 .4 1.7.3 3.6.9 5.3.3.8.8 1.7 1.6 1.7 1.2 0 1.3-2.2 1.6-3.6.3-1.4.6-2.7 1.7-2.7s1.4 1.3 1.7 2.7c.3 1.4.4 3.6 1.6 3.6.8 0 1.3-.9 1.6-1.7.6-1.7.5-3.6.9-5.3.3-1.4.8-2.4 1-4 .3-2.8-1-5-3.4-5.5-1.7-.3-3.5.4-5 2Z" />
    </svg>
  );
}

/**
 * Combined currency + amount control. Collapsed, it reads as just the currency symbol
 * ($ / U$) next to the amount, so the row stays compact. Clicking it expands an inline
 * currency selector beside the amount input, where there's room to change either; it
 * collapses again once focus/click moves elsewhere. When `currencyLocked` (edit mode, or
 * a credit note bound to one currency) the selector never shows — only the amount edits.
 */
function CurrencyAmountInput({ amount, currency, onAmountChange, onCurrencyChange, currencyLocked, placeholder, ariaLabel, className, amountInvalid, currencyInvalid }: {
  amount: number;
  currency: string;
  onAmountChange: (v: number) => void;
  onCurrencyChange?: (c: string) => void;
  currencyLocked?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  /** Pinta en rojo el importe / la moneda cuando la validación los rechaza. */
  amountInvalid?: boolean;
  currencyInvalid?: boolean;
}) {
  const { optionsFor } = useCurrencySettings();
  const options = optionsFor(currency);
  // Con una sola moneda no hay nada que elegir: se muestra el símbolo, igual
  // que en modo edición, en vez de un desplegable de un único elemento.
  const showSelector = !currencyLocked && !!onCurrencyChange && options.length > 1;

  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      {!showSelector ? (
        <span className={cn('flex h-8 shrink-0 items-center px-1 text-xs font-medium text-muted-foreground', currencyInvalid && 'text-destructive')}>{currencySymbol(currency)}</span>
      ) : (
        <Select value={currency} onValueChange={(v) => onCurrencyChange!(v)}>
          <SelectTrigger aria-invalid={currencyInvalid || undefined} className="h-8 w-[5.5rem] shrink-0 px-2 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {options.map((code) => (
              <SelectItem key={code} value={code}>{currencySymbol(code)} {code}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <FormattedNumberInput
        value={amount}
        onChange={onAmountChange}
        placeholder={placeholder || '0.00'}
        className="h-8 min-w-[5.5rem] flex-1 text-right text-sm"
        aria-label={ariaLabel}
        aria-invalid={amountInvalid || undefined}
      />
    </div>
  );
}

/** Field arrangement of an inline editor — selects its grid areas in globals.css. */
type InlineEditorLayout = 'quote' | 'invoice' | 'payment' | 'credit-note';

/**
 * Inline-editor frame: a highlighted card whose header states the action ("Nuevo/Editar
 * <tipo>") with the save/cancel controls pinned top-right, and the fields on a grid below.
 * The grid is sized off the editor's own width (container query `ledger-editor` in
 * globals.css), not the viewport: the ledger panel can be narrow on a wide window. Each
 * field claims its slot with `[grid-area:<name>]`, so rows stay aligned at any width.
 */
function InlineEditorShell({ title, controls, layout, children, belowSlot }: {
  title: React.ReactNode;
  controls: React.ReactNode;
  layout: InlineEditorLayout;
  children: React.ReactNode;
  /** Optional full-width area rendered below the fields (e.g. the payment allocations). */
  belowSlot?: React.ReactNode;
}) {
  return (
    <div className="ledger-editor relative rounded-lg border border-primary/50 bg-primary/5 px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
      {/* Header: "Nuevo/Editar <tipo>" on the left, save/cancel top-right. Sticky, so the
          controls stay reachable when a short panel makes the editor scroll (see the
          create-editor slot in PatientLedger); its opaque tinted background hides the
          fields scrolling underneath. */}
      <div className="ledger-editor-header sticky top-0 z-10 -mx-3 -mt-2.5 mb-2 flex items-center justify-between gap-2 rounded-t-lg px-3 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-primary">{title}</span>
        <div className="flex shrink-0 items-center gap-1">{controls}</div>
      </div>
      <div className="ledger-editor-grid" data-layout={layout}>{children}</div>
      {belowSlot}
    </div>
  );
}

/** El tope de descuento es un dato de runtime: el esquema se construye con el. */
const buildQuoteEditorSchema = (maxDiscountPct: number) => z.object({
  created_at: z.date(),
  due_date: z.date().optional(),
  currency: currencySchema,
  service_id: z.string().min(1),
  service_name: z.string().optional(),
  tooth_number: z.string().optional(),
  quantity: z.coerce.number().int().min(1),
  unit_price: z.coerce.number().min(0),
  doctor_id: z.string().optional(),
  sede_id: z.string().min(1),
  description: z.string().optional(),
  discount_mode: z.enum(['percent', 'amount']).nullish(),
  discount_value: z.coerce.number().min(0).nullish(),
}).superRefine((values, ctx) => {
  const base = computeGrossTotal(values.unit_price, values.quantity);
  if (!isDiscountWithinLimit(base, { mode: values.discount_mode, value: values.discount_value }, maxDiscountPct)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['discount_value'], message: 'Supera el descuento máximo permitido' });
  }
});
type QuoteEditorValues = z.infer<ReturnType<typeof buildQuoteEditorSchema>>;

/**
 * Inline create/edit editor for a Presupuesto (`quote`) or Tratamiento (`invoice`) line.
 * Enables the Debe editor; Haber is disabled. In edit mode (`editRow` set) which underlying
 * document gets updated depends on the row itself, not the `doc` prop:
 * - An unbilled presupuesto (`editRow.status === 'presupuestado'`) re-sends the whole quote
 *   via `QUOTES_UPSERT` by id, with the edited line merged into the `items` array and every
 *   sibling preserved. This is a single call on purpose: `quotes/upsert` rebuilds
 *   `quote_items` from scratch on every update (it deletes all rows and re-inserts them,
 *   rotating their ids), so a follow-up `QUOTES_LINES_UPSERT` by id would target a row that
 *   no longer exists ("No rows matching ... id=N"). The quote's doctor/notes/sede are real
 *   fields on that same call, so they stay editable here; the backend recalculates the total.
 * - A billed treatment with no payments yet (`facturado`) re-sends the whole invoice via
 *   `INVOICES_UPSERT` by id, passing every sibling item so nothing is lost — this preserves
 *   item ids for anything not being edited, and the invoice's date/doctor/notes are real
 *   fields on that same call, so they stay editable here.
 * - A billed treatment that already has payments and/or credit-note allocations against it
 *   (`parcial`/`pagado`) upserts just this one line via `INVOICE_ITEMS_EDIT_WITH_REALLOCATION`
 *   instead — changing the total there would otherwise leave those allocations pointing at
 *   an amount that no longer exists, so the backend releases them and re-applies as much as
 *   still fits (FIFO), before recalculating the invoice's total. That endpoint only touches
 *   the one line, so date/doctor/notes aren't offered here (no document-level fields to send).
 */
function QuoteInvoiceInlineEditor({ doc, editRow, editInvoice, editQuote, editItems, userId, currency, createdToastExtra, onCancel, onSaved }: {
  doc: 'quote' | 'invoice';
  editRow?: LedgerRow;
  /** The full invoice behind `editRow` — only set when editing a billed treatment. Its
   *  date/doctor/notes are only editable here for an unpaid (`facturado`) invoice, where
   *  they're real fields on `INVOICES_UPSERT`; an already-paid invoice edits through a
   *  line-only endpoint with no equivalent document-level fields. */
  editInvoice?: Invoice;
  /** The full quote behind `editRow` — only set when editing an unbilled presupuesto line.
   *  Supplies doctor/notes prefill and the other required fields (`total`, `status`, etc.)
   *  that must be carried over unchanged on the `QUOTES_UPSERT` doctor/notes patch. */
  editQuote?: Quote;
  /** Every sibling item of the quote/invoice being edited. Only actually needed (all of
   *  them) for the whole-invoice resend path; the line-only edit paths just look up this
   *  one item in it for prefill (e.g. `tooth_number`, which isn't on `LedgerRow`). */
  editItems?: (QuoteItem | InvoiceItem)[];
  userId: string;
  currency: string;
  createdToastExtra?: CreatedToastExtra;
  onCancel: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const t = useTranslations('PatientLedger');
  const { toast } = useToast();
  const { activeSede } = useAuth();
  const isEdit = !!editRow;
  const editKind: 'quote' | 'invoice' | 'invoice-reallocate' = editRow?.status === 'presupuestado'
    ? 'quote'
    : (editRow?.status === 'parcial' || editRow?.status === 'pagado')
      ? 'invoice-reallocate'
      : 'invoice';
  // Date/doctor/notes are always shown and editable, regardless of payment status. For
  // an already-paid invoice reallocation edit, they're saved via a document-level
  // INVOICES_UPSERT patch (siblings unchanged, so the total doesn't move and existing
  // payment/credit-note allocations aren't touched) run *before* the line-only
  // reallocation call — mirroring the presupuesto pattern above. A presupuesto's date
  // stays read-only since `quote/lines/upsert` has no date field of its own.
  const isDateReadOnly = isEdit && editKind === 'quote';
  const [submitting, setSubmitting] = React.useState(false);
  const editItem = editItems?.find((i) => i.id === editRow?.itemId);
  const [doctorName, setDoctorName] = React.useState(editInvoice?.doctor_name || editQuote?.doctor_name || editRow?.doctorName || '');

  const discounts = useDiscountSettings();
  const quoteEditorSchema = React.useMemo(() => buildQuoteEditorSchema(discounts.maxPct), [discounts.maxPct]);
  const form = useForm<QuoteEditorValues>({
    resolver: zodResolver(quoteEditorSchema),
    defaultValues: {
      created_at: editInvoice?.createdAt ? new Date(editInvoice.createdAt) : editRow?.date ? new Date(editRow.date) : new Date(),
      // New treatments default their due date to one month out; editing an existing one
      // just carries over whatever it already has (or nothing, if it never had one).
      // `due_date` is a DATE column — parsed by its calendar day, since `new Date('yyyy-MM-dd')`
      // reads it as UTC midnight and shows the previous day in UTC-3.
      due_date: editInvoice?.due_date
        ? parseISO(formatDate(editInvoice.due_date))
        : editRow?.dueDate
          ? parseISO(formatDate(editRow.dueDate))
          : (!isEdit && doc === 'invoice')
            ? addMonths(new Date(), 1)
            : undefined,
      currency: editInvoice?.currency || editQuote?.currency || editRow?.currency || currency,
      service_id: editItem?.service_id || editRow?.serviceId || '',
      service_name: editItem?.service_name || editRow?.label || '',
      tooth_number: (editItem as QuoteItem | undefined)?.tooth_number != null ? String((editItem as QuoteItem).tooth_number) : '',
      quantity: editItem?.quantity || editRow?.quantity || 1,
      unit_price: editItem?.unit_price ?? editRow?.unitPrice ?? 0,
      doctor_id: editInvoice?.doctor_id || editQuote?.doctor_id || editRow?.doctorId || '',
      sede_id: editInvoice?.sede_id || editQuote?.sede_id || (!isEdit ? (activeSede?.id || '') : ''),
      description: editInvoice?.notes || editQuote?.notes || editRow?.notes || '',
      // Al editar se rehidrata el descuento guardado; al crear se arranca sin el.
      discount_mode: editItem?.discount_mode ?? editRow?.discountMode ?? null,
      discount_value: editItem?.discount_value ?? editRow?.discountValue ?? null,
    },
  });
  const watchedName = form.watch('service_name');
  const createdAt = form.watch('created_at');
  const dueDate = form.watch('due_date');
  const selectedCurrency = form.watch('currency');
  const watchedQty = form.watch('quantity');
  const watchedPrice = form.watch('unit_price');
  const watchedDiscountMode = form.watch('discount_mode');
  const watchedDiscountValue = form.watch('discount_value');

  /** Importes de la unica linea que edita este formulario. */
  const lineTotals = React.useMemo(
    () => computeLineTotals(
      watchedPrice ?? 0,
      watchedQty ?? 0,
      discounts.enabled ? { mode: watchedDiscountMode, value: watchedDiscountValue } : null,
    ),
    [watchedPrice, watchedQty, discounts.enabled, watchedDiscountMode, watchedDiscountValue],
  );

  const onSubmit = async (values: QuoteEditorValues) => {
    if (submitting) return;
    // Campos de descuento y total NETO de la linea. Se calcula una vez y se
    // reutiliza en las cuatro rutas de guardado que tiene este editor.
    const lineDiscount = buildLineDiscountFields(
      values.unit_price,
      values.quantity,
      discounts.enabled ? { mode: values.discount_mode, value: values.discount_value } : null,
    );
    // Only a billed treatment (`doc === 'invoice'`) offers a due date at all — a
    // presupuesto has no invoice behind it yet, so `values.due_date` stays undefined there.
    if (values.due_date && values.due_date <= values.created_at) {
      toast({ title: t('errors.dueDateBeforeIssue'), variant: 'destructive' });
      return;
    }
    if (values.tooth_number && Number(values.tooth_number) < 0) {
      toast({ title: t('errors.negativeTooth'), variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      const qty = values.quantity || 1;
      const tooth = values.tooth_number ? Number(values.tooth_number) : null;
      const createdAtIso = toLocalISOString(preserveTimeIfToday(values.created_at));
      const dueDateIso = values.due_date ? toLocalISOString(preserveTimeIfToday(values.due_date)) : undefined;
      if (isEdit && editKind === 'quote') {
        // Single QUOTES_UPSERT: the quote's doctor/notes/sede are real fields on this call,
        // and `quotes/upsert` rebuilds `quote_items` from the `items` array on every update
        // (deleting every row and re-inserting it, which rotates their ids). So the edited
        // line has to travel inside that same array — a separate QUOTES_LINES_UPSERT by id
        // right after would hit a row this call already destroyed. Mirrors the billed
        // whole-invoice resend path below.
        const items = (editItems && editItems.length > 0 ? editItems : (editItem ? [editItem] : []))
          .map((i) => i.id === editRow!.itemId
            ? { id: i.id, service_id: values.service_id, quantity: qty, unit_price: values.unit_price, tooth_number: tooth, ...lineDiscount }
            // Las lineas hermanas se reenvian tal cual, con su descuento intacto.
            : { id: i.id, service_id: i.service_id, quantity: i.quantity, unit_price: i.unit_price, total: i.total,
                tooth_number: (i as QuoteItem).tooth_number ?? null,
                gross_total: i.gross_total, discount_mode: i.discount_mode ?? null, discount_value: i.discount_value ?? null, discount_amount: i.discount_amount ?? null });
        const total = items.reduce((sum, i) => sum + (i.total || 0), 0);
        const res = await api.post(API_ROUTES.SALES.QUOTES_UPSERT, {
          id: editRow!.quoteId,
          user_id: editQuote?.user_id ?? userId,
          doctor_id: values.doctor_id || undefined,
          sede_id: Number(values.sede_id),
          total,
          currency: editQuote?.currency ?? values.currency,
          status: editQuote?.status ?? 'draft',
          payment_status: editQuote?.payment_status ?? 'unpaid',
          billing_status: editQuote?.billing_status ?? 'not invoiced',
          exchange_rate: editQuote?.exchange_rate ?? 1,
          created_at: editQuote?.createdAt ?? createdAtIso,
          notes: values.description || '',
          items,
          is_sales: true,
        });
        if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
        toast({ title: t('toasts.itemUpdated') });
      } else if (isEdit && editKind === 'invoice-reallocate') {
        // Document-level fields (date/doctor/notes) aren't accepted by the reallocation
        // endpoint below, so patch them first via INVOICES_UPSERT — same pattern as the
        // quote branch above: every sibling item is sent back unchanged (by id) so the
        // total doesn't move, which leaves the existing payment/credit-note allocations
        // untouched. The line's own quantity/price change is applied right after by the
        // reallocation call, which recalculates the total itself.
        if (editInvoice) {
          const siblingItems = (editItems || []).map((i) => ({
            id: i.id,
            service_id: i.service_id,
            quantity: i.quantity,
            unit_price: i.unit_price,
            total: i.total,
            tooth_number: (i as QuoteItem).tooth_number ?? null,
          }));
          const invoiceRes = await api.post(API_ROUTES.SALES.INVOICES_UPSERT, {
            id: editInvoice.id,
            user_id: editInvoice.user_id,
            doctor_id: values.doctor_id || undefined,
            sede_id: Number(values.sede_id),
            total: editInvoice.total,
            currency: editInvoice.currency,
            created_at: createdAtIso,
            due_date: dueDateIso,
            notes: values.description || '',
            is_historical: editInvoice.is_historical ?? false,
            items: siblingItems,
            type: 'invoice',
            is_sales: true,
          });
          if (Array.isArray(invoiceRes) && invoiceRes[0]?.code >= 400) throw new Error(invoiceRes[0]?.message);
        }
        // A single invoice_items row, matched by id — the backend releases whatever
        // payment_allocations/invoice_allocations already pointed at this invoice, edits
        // the line, recalculates the total, and re-applies as much of what was released as
        // still fits (FIFO), before responding with what didn't fit as `released_amount`.
        const res = await api.post(API_ROUTES.SALES.INVOICE_ITEMS_EDIT_WITH_REALLOCATION, {
          invoice_id: editRow!.invoiceId,
          item_id: editRow!.itemId,
          service_id: values.service_id,
          quantity: qty,
          unit_price: values.unit_price,
          tooth_number: tooth,
          ...lineDiscount,
        });
        const result = Array.isArray(res) ? res[0] : res;
        if (result?.error || (typeof result?.code === 'number' && result.code >= 400)) {
          throw new Error(result?.message);
        }
        const released = Number(result?.released_amount) || 0;
        toast({
          title: t('toasts.itemUpdated'),
          description: released > 0.005 ? t('toasts.releasedCredit', { amount: fmtAmountZero(released, values.currency) }) : undefined,
        });
      } else if (isEdit) {
        // Re-send the whole invoice (all sibling items preserved by id), overriding the
        // edited line, so the invoice-level fields (date, doctor, notes) and the line
        // save together.
        const items = (editItems && editItems.length > 0 ? editItems : (editItem ? [editItem] : []))
          .map((i) => i.id === editRow!.itemId
            ? { id: i.id, service_id: values.service_id, quantity: qty, unit_price: values.unit_price, tooth_number: tooth, ...lineDiscount }
            // Las lineas hermanas se reenvian tal cual, con su descuento intacto.
            : { id: i.id, service_id: i.service_id, quantity: i.quantity, unit_price: i.unit_price, total: i.total, tooth_number: (i as QuoteItem).tooth_number ?? null,
                gross_total: i.gross_total, discount_mode: i.discount_mode ?? null, discount_value: i.discount_value ?? null, discount_amount: i.discount_amount ?? null });
        const total = items.reduce((sum, i) => sum + (i.total || 0), 0);
        const res = await api.post(API_ROUTES.SALES.INVOICES_UPSERT, {
          id: editRow!.invoiceId,
          user_id: userId,
          ...(values.doctor_id ? { doctor_id: values.doctor_id } : {}),
          sede_id: Number(values.sede_id),
          total,
          currency: values.currency,
          created_at: createdAtIso,
          due_date: dueDateIso,
          notes: values.description || '',
          is_historical: editInvoice?.is_historical ?? false,
          items,
          type: 'invoice',
          is_sales: true,
        });
        if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
        toast({ title: t('toasts.itemUpdated') });
      } else {
        const item = {
          service_id: values.service_id,
          service_name: values.service_name,
          quantity: qty,
          unit_price: values.unit_price,
          tooth_number: tooth,
          ...lineDiscount,
        };
        if (doc === 'quote') {
          const res = await api.post(API_ROUTES.SALES.QUOTES_UPSERT, {
            user_id: userId,
            doctor_id: values.doctor_id || undefined,
            sede_id: Number(values.sede_id),
            total: lineDiscount.total,
            gross_total: lineDiscount.gross_total,
            discount_scope: discounts.enabled ? discounts.scope : null,
            discount_amount: lineDiscount.discount_amount,
            currency: values.currency,
            status: 'draft',
            payment_status: 'unpaid',
            billing_status: 'not invoiced',
            exchange_rate: 1,
            created_at: createdAtIso,
            notes: values.description || '',
            patient_confirmed: false,
            items: [item],
            is_sales: true,
          });
          if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
          toast({ title: t('toasts.quoteCreated'), ...createdToastExtra?.([values.currency]) });
        } else {
          const res = await api.post(API_ROUTES.SALES.INVOICES_UPSERT, {
            user_id: userId,
            doctor_id: values.doctor_id || undefined,
            sede_id: Number(values.sede_id),
            total: lineDiscount.total,
            gross_total: lineDiscount.gross_total,
            discount_scope: discounts.enabled ? discounts.scope : null,
            discount_amount: lineDiscount.discount_amount,
            currency: values.currency,
            created_at: createdAtIso,
            due_date: dueDateIso,
            notes: values.description || '',
            is_historical: false,
            items: [item],
            type: 'invoice',
            is_sales: true,
          });
          if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
          toast({ title: t('toasts.treatmentCreated'), ...createdToastExtra?.([values.currency]) });
        }
      }
      await onSaved();
    } catch (e: any) {
      toast({ title: e?.message || t(isEdit ? 'toasts.itemUpdateError' : doc === 'quote' ? 'toasts.quoteCreateError' : 'toasts.treatmentCreateError'), variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // Sin <FormField> no hay <FormMessage>: los campos rechazados se marcan en rojo con
  // aria-invalid y un toast avisa, para que el clic en guardar nunca quede mudo.
  const errors = form.formState.errors;
  const onInvalid = (invalid: FieldErrors<QuoteEditorValues>) => {
    toast({ title: t(invalid.sede_id && Object.keys(invalid).length === 1 ? 'errors.sedeRequired' : 'errors.requiredFields'), variant: 'destructive' });
  };

  const editorTitle = `${t(isEdit ? 'inline.edit' : 'inline.new')} ${t(doc === 'quote' ? 'inline.addQuote' : 'inline.addTreatment')}`;

  return (
    <form onSubmit={form.handleSubmit(onSubmit, onInvalid)}>
      <InlineEditorShell
        title={editorTitle}
        controls={<EditorControls submitting={submitting} onCancel={onCancel} />}
        // Due date only applies to a billed treatment — a presupuesto has no invoice
        // behind it yet, so the `quote` layout has no `due` slot.
        layout={doc}
      >
        {isDateReadOnly ? (
          <FieldIcon icon={Calendar} className="[grid-area:date]">
            <span className="flex h-8 items-center pl-7 text-xs text-muted-foreground">{formatDisplayDate(editRow!.date)}</span>
          </FieldIcon>
        ) : (
          <FieldIcon icon={Calendar} className="[grid-area:date]">
            <DatePickerInput
              aria-label={t('fields.date')}
              value={format(createdAt, 'yyyy-MM-dd')}
              onChange={(iso) => iso && form.setValue('created_at', parseISO(iso), { shouldValidate: true })}
              aria-invalid={!!errors.created_at}
              className="h-8 pl-7 text-xs"
            />
          </FieldIcon>
        )}
        {doc === 'invoice' && (
          <FieldIcon icon={CalendarClock} className="[grid-area:due]">
            <DatePickerInput
              value={dueDate ? format(dueDate, 'yyyy-MM-dd') : undefined}
              onChange={(iso) => form.setValue('due_date', iso ? parseISO(iso) : undefined, { shouldValidate: true })}
              disabledDays={(date) => date <= createdAt}
              placeholder={t('fields.dueDate')}
              aria-label={t('fields.dueDate')}
              aria-invalid={!!errors.due_date}
              className="h-8 pl-7 text-xs"
            />
          </FieldIcon>
        )}
        <FieldIcon icon={Stethoscope} className="[grid-area:svc]">
          <ServiceSelector
            isSales
            value={form.watch('service_id')}
            selectedServiceName={watchedName}
            onValueChange={(serviceId, service) => {
              form.setValue('service_id', serviceId, { shouldValidate: true });
              if (service) {
                form.setValue('service_name', service.name);
                form.setValue('unit_price', Number(service.price) || 0);
                // Currency defaults to the service's own currency on a new line; on an
                // existing one the currency is fixed, so leave it untouched.
                if (!isEdit && service.currency) {
                  form.setValue('currency', service.currency, { shouldValidate: true });
                }
              }
            }}
            placeholder={t('fields.searchService')}
            triggerText={t('fields.selectService')}
            aria-invalid={!!errors.service_id}
            className="h-8 pl-7"
          />
        </FieldIcon>
        <FieldIcon icon={Hash} className="[grid-area:qty]">
          <Input
            type="number"
            min={1}
            placeholder={t('fields.quantity')}
            aria-label={t('fields.quantity')}
            aria-invalid={!!errors.quantity}
            className="h-8 pl-7 text-sm"
            {...form.register('quantity')}
          />
        </FieldIcon>
        {/* Price+currency and the discount share one slot so the discount never ends up
            orphaned on its own row; when the slot is too narrow for both, the discount
            wraps under the price inside it. */}
        <div className="flex flex-wrap items-center gap-1.5 [grid-area:amt]">
          {/* Single price+currency control: currency defaults to the service's and only
              surfaces its selector when the field is clicked to edit (edit mode keeps it
              fixed). */}
          <CurrencyAmountInput
            amount={form.watch('unit_price')}
            currency={selectedCurrency}
            onAmountChange={(v) => form.setValue('unit_price', v, { shouldValidate: true })}
            onCurrencyChange={(c) => form.setValue('currency', c, { shouldValidate: true })}
            currencyLocked={isEdit}
            ariaLabel={t('fields.price')}
            amountInvalid={!!errors.unit_price}
            currencyInvalid={!!errors.currency}
            className="min-w-0 flex-1 basis-[11.5rem]"
          />
          {/* Descuento, inline junto al precio. Este editor maneja una sola
              linea, asi que los dos ambitos colapsan en lo mismo. */}
          {discounts.enabled && (
            <DiscountControl
              className="shrink-0"
              mode={watchedDiscountMode}
              value={watchedDiscountValue}
              base={lineTotals.gross_total}
              currency={selectedCurrency}
              maxPct={discounts.maxPct}
              defaultPct={discounts.defaultPct}
              canApply={discounts.canApply}
              onApply={(next) => {
                form.setValue('discount_mode', next.mode ?? null, { shouldDirty: true });
                form.setValue('discount_value', next.value ?? null, { shouldDirty: true, shouldValidate: true });
              }}
              onRemove={() => {
                form.setValue('discount_mode', null, { shouldDirty: true });
                form.setValue('discount_value', null, { shouldDirty: true, shouldValidate: true });
              }}
            />
          )}
        </div>
        <FieldIcon icon={UserRound} className="[grid-area:doc]">
          <DoctorSelector
            value={form.watch('doctor_id')}
            selectedDoctorName={doctorName}
            onValueChange={(doctorId, doctor) => {
              form.setValue('doctor_id', doctorId);
              setDoctorName(doctor?.name || '');
            }}
            placeholder={t('fields.searchDoctor')}
            triggerText={t('fields.selectDoctor')}
            className="h-8 pl-7"
          />
        </FieldIcon>
        <FieldIcon icon={MapPin} className="[grid-area:sede]">
          <SedeSelector
            value={form.watch('sede_id')}
            onValueChange={(sedeId) => form.setValue('sede_id', sedeId, { shouldValidate: true })}
            placeholder={t('fields.searchSede')}
            triggerText={t('fields.selectSede')}
            aria-invalid={!!errors.sede_id}
            className="h-8 pl-7"
          />
        </FieldIcon>
        <FieldIcon icon={StickyNote} className="[grid-area:notes]">
          <Input
            placeholder={t('fields.notes')}
            aria-label={t('fields.notes')}
            className="h-8 pl-7 text-sm"
            {...form.register('description')}
          />
        </FieldIcon>
        {/* The tooth glyph is the picker trigger: the slot is too narrow for a separate button. */}
        <ToothInputWithPicker
          className="[grid-area:tooth]"
          size="sm"
          value={form.watch('tooth_number')}
          onChange={(next) => form.setValue('tooth_number', next, { shouldDirty: true, shouldValidate: true })}
        >
          <Input
            type="number"
            min={0}
            placeholder={t('fields.tooth')}
            aria-label={t('fields.tooth')}
            aria-invalid={!!errors.tooth_number}
            className="h-8 pl-7 text-sm"
            {...form.register('tooth_number')}
          />
        </ToothInputWithPicker>
      </InlineEditorShell>
    </form>
  );
}

const paymentEditorSchema = z.object({
  created_at: z.date(),
  currency: currencySchema,
  payment_amount: z.coerce.number().positive(),
  payment_method_id: z.string().min(1),
  notes: z.string().optional(),
  is_historical: z.boolean().default(false),
  /** Only used when the payment is applied to invoices in another currency. */
  exchange_rate: z.coerce.number().min(0).default(0),
});
type PaymentEditorValues = z.infer<typeof paymentEditorSchema>;

/** A patient invoice with an outstanding balance, offered as a payment allocation target. */
export type PendingInvoiceLite = {
  id: string;
  docNo: string;
  date: string;
  pending: number;
  currency: string;
};

/** A pending invoice as offered to one specific payment. */
type PendingRow = PendingInvoiceLite & {
  isCross: boolean;
  pendingInPayment: number;
};

/**
 * Inline editor for a Nuevo Pago — creates a single payment via `INVOICE_PAYMENT`
 * (`is_prepaid: true`), always sending `invoice_allocations` so the backend books it against
 * outstanding invoices (in the payment's currency). By default this allocation is FIFO
 * (oldest pending invoice first) computed silently — the panel isn't shown. If the user
 * picks "seleccionar tratamientos pendientes" they take over that distribution by hand
 * (still starting from the same FIFO default). The allocated sum may be less than the total
 * payment — the remainder is booked as credit via `is_prepaid: true` — but it can never
 * exceed it.
 *
 * Invoices in the clinic's other currency can take the payment too, converted at the cash
 * session's rate (see `@/lib/payment-conversion`). The payment and its cash movement keep
 * their original amount and currency; the converted figure lives on each allocation. A
 * payment with conversion must be fully allocated: no leftover is accepted.
 *
 * In edit mode (`editRow`/`editPayment` set) saving instead calls
 * `PAYMENT_EDIT_WITH_REALLOCATION`: the backend updates the payment row in place (so no
 * duplicate "payment received" email, and the original cash session isn't lost), then
 * releases and re-applies (FIFO) whatever invoice allocations the payment already had
 * against the new amount. Because reallocation is automatic, the "seleccionar tratamientos
 * pendientes" panel — which is for choosing new allocations — doesn't apply here and is
 * hidden in edit mode.
 */
function PaymentInlineEditor({ userId, patientName, patientEmail, currency, pendingInvoices, editRow, editPayment, maxEditAmount, createdToastExtra, onCancel, onSaved }: {
  userId: string;
  patientName?: string;
  patientEmail?: string;
  currency: string;
  pendingInvoices: PendingInvoiceLite[];
  editRow?: LedgerRow;
  editPayment?: Payment;
  /** Ceiling on the edited amount: raising a payment with conversion would leave a leftover. */
  maxEditAmount?: number;
  createdToastExtra?: CreatedToastExtra;
  onCancel: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const t = useTranslations('PatientLedger');
  const tCommon = useTranslations('Common');
  const helpScope = useHelpScope();
  const { toast } = useToast();
  const { user: operator, checkActiveSession, activeCashSession } = useAuth();
  const { validateActiveSession, showCashSessionError } = useCashSessionValidation();
  const { code: primaryCurrency, secondaryCode } = useCurrencySettings();
  const isEdit = !!editRow;
  const [submitting, setSubmitting] = React.useState(false);
  // Synchronous lock: `submitting` only takes effect on the next render.
  const submitLockRef = React.useRef(false);
  const sessionRate = Number(activeCashSession?.data?.opening_details?.date_rate) || 0;
  const [paymentMethods, setPaymentMethods] = React.useState<PaymentMethod[]>([]);

  const form = useForm<PaymentEditorValues>({
    resolver: zodResolver(paymentEditorSchema),
    defaultValues: {
      created_at: editPayment?.payment_date ? new Date(editPayment.payment_date) : new Date(),
      currency: editPayment?.source_currency || currency,
      // What was actually paid, in its own currency — never the amount converted to the invoice's.
      payment_amount: editPayment ? Math.abs(editPayment.source_amount ?? editPayment.amount_applied ?? 0) : 0,
      payment_method_id: editPayment?.payment_method_id || '',
      notes: editPayment?.notes || '',
      is_historical: editPayment?.is_historical || false,
      exchange_rate: sessionRate,
    },
  });

  React.useEffect(() => {
    void getPaymentMethods().then((methods) => {
      setPaymentMethods(methods);
      // `/user_payments` returns `payment_method_id`, so the select preselects from the
      // first render. Fallback for a deployment still on the older flow, which only sent
      // the method's code/name: resolve the id from them once the methods are loaded.
      if (isEdit && editPayment && !methods.some((m) => m.id === form.getValues('payment_method_id'))) {
        const matched = methods.find((m) =>
          (editPayment.payment_method_code && m.code === editPayment.payment_method_code)
          || (editPayment.payment_method && m.name.toLowerCase() === editPayment.payment_method.toLowerCase()));
        if (matched) form.setValue('payment_method_id', matched.id, { shouldValidate: true });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const createdAt = form.watch('created_at');
  const isHistorical = form.watch('is_historical');
  const amount = form.watch('payment_amount') || 0;
  const selectedCurrency = form.watch('currency');

  const exchangeRate = form.watch('exchange_rate') || 0;
  const rateTouchedRef = React.useRef(false);

  // The rate follows the open session until someone types one. A historical payment isn't
  // at today's rate, so it starts empty and has to be typed in.
  React.useEffect(() => {
    rateTouchedRef.current = false;
  }, [isHistorical]);
  React.useEffect(() => {
    if (rateTouchedRef.current) return;
    form.setValue('exchange_rate', isHistorical ? 0 : sessionRate);
  }, [form, isHistorical, sessionRate]);

  const pair = React.useMemo<CurrencyPair>(
    () => ({ primary: primaryCurrency, secondary: secondaryCode, rate: exchangeRate }),
    [primaryCurrency, secondaryCode, exchangeRate],
  );

  // Pending invoices this payment can reach, in FIFO order: its own currency first, then
  // the clinic's other currency. `pendingInPayment` is what each one owes in the payment's
  // currency, which is the unit every allocation below is typed and compared in.
  const sortedPending = React.useMemo<PendingRow[]>(
    () => sortAllocatableInvoices(pendingInvoices, selectedCurrency, pair)
      .map((inv) => ({
        ...inv,
        isCross: inv.currency !== selectedCurrency,
        pendingInPayment: pendingInPaymentCurrency(inv, selectedCurrency, pair),
      })),
    [pendingInvoices, selectedCurrency, pair],
  );
  const hasCrossPending = sortedPending.some((inv) => inv.isCross);

  // Allocation state: `alloc[invoiceId] = amount`, in the payment's currency. Presence = the
  // invoice is included.
  const [showAllocations, setShowAllocations] = React.useState(false);
  const [alloc, setAlloc] = React.useState<Record<string, number>>({});
  const [allocManual, setAllocManual] = React.useState(false);

  const distributeFifo = React.useCallback(
    (total: number): Record<string, number> => distributeAcrossInvoices(total, sortedPending, selectedCurrency, pair),
    [sortedPending, selectedCurrency, pair],
  );

  // The amount goes past what its own currency owes, so part of it would be converted. That
  // can't happen out of sight: the panel stays open while this holds.
  const samePendingTotal = round2(sortedPending.filter((inv) => !inv.isCross).reduce((sum, inv) => sum + inv.pending, 0));
  const needsConversion = !isEdit && hasCrossPending && round2(amount - samePendingTotal) > 0.005;

  React.useEffect(() => {
    if (needsConversion) setShowAllocations(true);
  }, [needsConversion]);

  // Auto-redistribute (oldest first) whenever the total changes, until the user edits.
  React.useEffect(() => {
    if (showAllocations && !allocManual) setAlloc(distributeFifo(amount));
  }, [showAllocations, allocManual, amount, distributeFifo]);

  // Switching currency invalidates any manual allocation (it's keyed to the previous
  // currency's invoices) — fall back to a fresh FIFO distribution in the new currency.
  React.useEffect(() => {
    setAllocManual(false);
  }, [selectedCurrency]);

  const allocated = round2(Object.values(alloc).reduce((s, a) => s + a, 0));
  // Positive `difference` = leftover (amount > allocated) — goes to the patient's credit,
  // unless the payment involves a conversion, which must be fully allocated. Negative =
  // over-allocation (allocated > amount) — that's invalid, the payment can't cover more than
  // what's being paid.
  const difference = round2(amount - allocated);
  const allocOverage = showAllocations && difference < -0.005;
  const allocLeftover = showAllocations && difference > 0.005;
  const allocHasConversion = allocationHasConversion(alloc, sortedPending, selectedCurrency);
  const conversionLeftover = allocLeftover && (allocHasConversion || (needsConversion && !allocManual));
  const rateMissing = (needsConversion && !allocManual || allocHasConversion) && !(exchangeRate > 0);
  const maxPayable = maxPayableAmount(sortedPending, selectedCurrency, pair);
  // Per-row: an allocation can never exceed what that treatment actually still owes,
  // regardless of how the total payment compares — flagged inline, not silently clamped,
  // so the user sees exactly which row is the problem.
  const rowExceedsPending = React.useCallback(
    (inv: PendingRow) => (alloc[inv.id] ?? 0) > inv.pendingInPayment + 0.005,
    [alloc],
  );
  const hasInvalidAllocation = showAllocations && (allocOverage || conversionLeftover || rateMissing || sortedPending.some(rowExceedsPending));

  const toggleInvoice = (inv: PendingRow) => {
    setAllocManual(true);
    setAlloc((prev) => {
      const next = { ...prev };
      if (inv.id in next) { delete next[inv.id]; return next; }
      const others = round2(Object.values(next).reduce((s, a) => s + a, 0));
      next[inv.id] = round2(Math.min(inv.pendingInPayment, Math.max(0, amount - others)));
      return next;
    });
  };

  // Not clamped to `inv.pending`/`amount` here — an over-limit value is kept as typed so
  // the row can show a visible error instead of silently rewriting what the user entered.
  const setInvoiceAmount = (inv: PendingRow, value: number) => {
    setAllocManual(true);
    setAlloc((prev) => ({ ...prev, [inv.id]: round2(Math.max(0, value || 0)) }));
  };

  const toggleAllocationsPanel = () => {
    if (showAllocations) {
      setShowAllocations(false);
      setAlloc({});
      setAllocManual(false);
    } else {
      setShowAllocations(true);
      setAllocManual(false); // triggers a fresh FIFO distribution via the effect
    }
  };

  const onSubmit = async (values: PaymentEditorValues) => {
    if (submitLockRef.current || !operator) return;
    if (isEdit) {
      if (!editRow?.paymentId) return;
      if (maxEditAmount != null && values.payment_amount > maxEditAmount + 0.005) {
        toast({ title: t('conversion.editExceeds', { amount: fmtAmountZero(maxEditAmount, values.currency) }), variant: 'destructive' });
        return;
      }
      submitLockRef.current = true;
      setSubmitting(true);
      try {
        const res = await api.post(API_ROUTES.SALES.PAYMENT_EDIT_WITH_REALLOCATION, {
          payment_id: editRow.paymentId,
          payment_date: toLocalISOString(preserveTimeIfToday(values.created_at)),
          amount: values.payment_amount,
          payment_method_id: values.payment_method_id,
          notes: values.notes || '',
          is_historical: values.is_historical,
        });
        const result = Array.isArray(res) ? res[0] : res;
        if (result?.error || (typeof result?.code === 'number' && result.code >= 400)) {
          throw new Error(result?.message);
        }
        const released = Number(result?.released_amount) || 0;
        // A smaller payment takes money off its invoices, it doesn't free any: that part is owed again.
        toast({
          title: t('toasts.paymentUpdated'),
          description: released > 0.005 ? t('toasts.releasedPending', { amount: fmtAmountZero(released, values.currency) }) : undefined,
        });
        await checkActiveSession();
        await onSaved();
      } catch (e: any) {
        toast({ title: e?.message || t('toasts.paymentUpdateError'), variant: 'destructive' });
      } finally {
        submitLockRef.current = false;
        setSubmitting(false);
      }
      return;
    }
    // Manual mode uses whatever the user built in `alloc`; otherwise (panel never opened)
    // fall back to a silent FIFO distribution over the pending invoices — same default the
    // manual panel itself starts from, just applied without the user opening it.
    const allocSource = showAllocations ? alloc : distributeFifo(values.payment_amount);
    const invoiceAllocations = buildAllocationsPayload(allocSource, sortedPending, values.currency, pair);
    if (rateMissing) {
      toast({ title: t('conversion.rateRequired'), variant: 'destructive' });
      return;
    }
    if (conversionLeftover) {
      toast({ title: t('conversion.leftoverBlocked', { amount: fmtAmountZero(difference, values.currency) }), variant: 'destructive' });
      return;
    }
    if (showAllocations) {
      if (invoiceAllocations.length === 0) {
        toast({ title: t('allocations.noneSelected'), variant: 'destructive' });
        return;
      }
      const overPending = sortedPending.find(rowExceedsPending);
      if (overPending) {
        toast({ title: t('allocations.exceedsPending'), variant: 'destructive' });
        return;
      }
      // Allocated may be less than the payment (the rest becomes credit) but never more.
      if (round2(allocated - values.payment_amount) > 0.005) {
        toast({ title: t('allocations.mismatch', { amount: fmtAmountZero(round2(allocated - values.payment_amount), values.currency) }), variant: 'destructive' });
        return;
      }
    }
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      let sessionId: string | null = null;
      if (!values.is_historical) {
        const validation = await validateActiveSession();
        if (!validation.isValid) {
          showCashSessionError(validation.error);
          return;
        }
        sessionId = validation.sessionId ?? null;
      }
      const method = paymentMethods.find((m) => m.id === values.payment_method_id);
      const res: any = await api.post(API_ROUTES.SALES.INVOICE_PAYMENT, {
        cash_session_id: sessionId,
        user: operator,
        client_user: { id: userId, name: patientName || '', email: patientEmail || '' },
        // One payment; when present, the backend allocates it to these invoices.
        ...(invoiceAllocations.length > 0 ? { invoice_allocations: invoiceAllocations } : {}),
        query: {
          payment_date: toLocalISOString(preserveTimeIfToday(values.created_at)),
          amount: values.payment_amount,
          method: method?.name,
          payment_method_id: values.payment_method_id,
          status: 'completed',
          user_id: userId,
          is_sales: true,
          is_prepaid: true,
          invoice_currency: values.currency,
          payment_currency: values.currency,
          // Always 1 on the payment: it stays in its own currency. Each allocation carries
          // the rate it was converted at.
          exchange_rate: 1,
          notes: values.notes || '',
          is_historical: values.is_historical,
        },
      }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
      if (res?.error && res?.code >= 400) throw new Error(res.message);
      if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
      // Converted money shows up in the invoices' currency, not in the payment's.
      const landedIn = invoiceAllocations.length > 0
        ? sortedPending.filter((inv) => (allocSource[inv.id] || 0) > 0).map((inv) => inv.currency)
        : [values.currency];
      toast({ title: t('toasts.paymentCreated'), ...createdToastExtra?.(landedIn) });
      await checkActiveSession();
      await onSaved();
    } catch (e: any) {
      if (isTimeoutError(e)) {
        // It may have gone through on the backend: reload so nobody charges it twice.
        toast({ title: tCommon('timeoutError'), variant: 'destructive' });
        await onSaved();
      } else {
        toast({ title: e?.message || t('toasts.paymentCreateError'), variant: 'destructive' });
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  // El schema de Zod corta el submit antes de llegar a `onSubmit`, así que sin este handler
  // el usuario clickea guardar y no pasa absolutamente nada. Avisa por el mismo canal que el
  // resto de las validaciones del ledger (toast destructivo con una clave de `errors.*`); el
  // borde rojo del campo lo pone `formState.errors` más abajo.
  const onInvalid = (errors: FieldErrors<PaymentEditorValues>) => {
    const message = errors.payment_method_id
      ? t('errors.methodRequired')
      : errors.payment_amount
        ? t('errors.amountRequired')
        : t('errors.requiredFields');
    toast({ title: message, variant: 'destructive' });
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit, onInvalid)}>
      <InlineEditorShell
        title={`${t(isEdit ? 'inline.edit' : 'inline.new')} ${t('inline.addPayment')}`}
        controls={<EditorControls submitting={submitting} onCancel={onCancel} disabled={hasInvalidAllocation} />}
        layout="payment"
        belowSlot={!isEdit && showAllocations && (
          <div className="mt-3 rounded-md border border-border bg-background/70 p-2.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium">{t('allocations.title')}</span>
              <span className={cn('tabular-nums', allocOverage ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400')}>
                {t('allocations.allocated')}: {fmtAmountZero(allocated, selectedCurrency)} / {fmtAmountZero(amount, selectedCurrency)}
                {allocOverage && ` · ${t('allocations.exceeds', { amount: fmtAmountZero(Math.abs(difference), selectedCurrency) })}`}
              </span>
            </div>
            {hasCrossPending && (
              <label data-help-id={composeHelpId(helpScope, 'field', 'payment_exchange_rate')} className="mb-2 flex items-center justify-between gap-2 text-xs">
                <span className="min-w-0">
                  <span className="font-medium">{t('conversion.rate')}</span>
                  <span className="block text-muted-foreground">{t('conversion.rateHint', { primary: primaryCurrency, secondary: secondaryCode ?? '' })}</span>
                </span>
                <FormattedNumberInput
                  value={exchangeRate}
                  onChange={(v) => { rateTouchedRef.current = true; form.setValue('exchange_rate', v, { shouldValidate: true }); }}
                  placeholder="0.00"
                  aria-label={t('conversion.rate')}
                  aria-invalid={rateMissing || undefined}
                  className={cn('h-7 w-24 shrink-0 text-right text-xs', rateMissing && 'border-destructive text-destructive focus-visible:ring-destructive')}
                />
              </label>
            )}
            {rateMissing && (
              <div className="mb-2 text-xs text-destructive">{t('conversion.rateRequired')}</div>
            )}
            {allocLeftover && !conversionLeftover && (
              <div className="mb-2 text-xs text-muted-foreground">
                {t('allocations.leftoverCredit', { amount: fmtAmountZero(difference, selectedCurrency) })}
              </div>
            )}
            {conversionLeftover && !rateMissing && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-destructive">
                <span className="min-w-0 flex-1">{t('conversion.leftoverBlocked', { amount: fmtAmountZero(difference, selectedCurrency) })}</span>
                {!allocManual && maxPayable > 0.005 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 text-xs"
                    onClick={() => form.setValue('payment_amount', maxPayable, { shouldValidate: true })}
                  >
                    {t('conversion.useMax', { amount: fmtAmountZero(maxPayable, selectedCurrency) })}
                  </Button>
                )}
              </div>
            )}
            {sortedPending.length === 0 ? (
              <div className="py-2 text-center text-xs text-muted-foreground">{t('allocations.noPending')}</div>
            ) : (
              <div className="space-y-1.5">
                {sortedPending.map((inv) => {
                  const included = inv.id in alloc;
                  const rowInvalid = included && rowExceedsPending(inv);
                  return (
                    <div key={inv.id} className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 text-xs">
                        <Checkbox checked={included} onCheckedChange={() => toggleInvoice(inv)} disabled={inv.isCross && !(exchangeRate > 0)} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{t('docLine.treatment')}: {inv.docNo}</div>
                          <div className="truncate text-muted-foreground">
                            {formatDisplayDate(inv.date)} · {t('allocations.pending')}: {fmtAmountZero(inv.pending, inv.currency)}
                          </div>
                          {inv.isCross && included && (alloc[inv.id] ?? 0) > 0.005 && !rowInvalid && (
                            <div className="truncate text-muted-foreground">
                              {t('conversion.equivalent', { amount: fmtAmountZero(targetAmountFor(alloc[inv.id], inv, selectedCurrency, pair), inv.currency) })}
                            </div>
                          )}
                        </div>
                        <FormattedNumberInput
                          value={included ? alloc[inv.id] : 0}
                          onChange={(v) => setInvoiceAmount(inv, v)}
                          placeholder="0.00"
                          disabled={inv.isCross && !(exchangeRate > 0)}
                          className={cn(
                            'h-7 w-24 shrink-0 text-right text-xs',
                            !included && 'opacity-50',
                            rowInvalid && 'border-destructive text-destructive focus-visible:ring-destructive',
                          )}
                        />
                      </div>
                      {rowInvalid && (
                        <div className="pl-6 text-[11px] text-destructive">{t('allocations.exceedsPending')}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      >
        <FieldIcon icon={Calendar} className="[grid-area:date]">
          <DatePickerInput
            value={format(createdAt, 'yyyy-MM-dd')}
            onChange={(iso) => iso && form.setValue('created_at', parseISO(iso))}
            className="h-8 pl-7 text-xs"
          />
        </FieldIcon>
        <FieldIcon icon={CreditCard} className="[grid-area:method]">
          {/* Inside a <form>, Radix mirrors the value into a hidden native <select> whose
              options register one render after the items. A value set in the same render
              as the options arrive finds no option there and comes back as '' — ignore it,
              the method can't be cleared by hand anyway. */}
          <Select
            value={form.watch('payment_method_id')}
            onValueChange={(v) => {
              if (v) form.setValue('payment_method_id', v, { shouldValidate: true });
            }}
          >
            <SelectTrigger
              aria-invalid={!!form.formState.errors.payment_method_id}
              className={cn(
                'h-8 pl-7 text-sm',
                form.formState.errors.payment_method_id && 'border-destructive text-destructive focus:ring-destructive',
              )}
            >
              <SelectValue placeholder={t('fields.selectMethod')} />
            </SelectTrigger>
            <SelectContent>
              {paymentMethods.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </FieldIcon>
        {/* Amount + currency: shows just "$/U$ 0,00" until clicked, then reveals the
            currency selector alongside the amount (fixed currency in edit mode). */}
        <CurrencyAmountInput
          amount={form.watch('payment_amount')}
          currency={selectedCurrency}
          onAmountChange={(v) => form.setValue('payment_amount', v, { shouldValidate: true })}
          onCurrencyChange={(c) => form.setValue('currency', c, { shouldValidate: true })}
          currencyLocked={isEdit}
          ariaLabel={t('fields.amount')}
          amountInvalid={!!form.formState.errors.payment_amount}
          currencyInvalid={!!form.formState.errors.currency}
          className="[grid-area:amt]"
        />
        <FieldIcon icon={StickyNote} className="[grid-area:notes]">
          <Input
            placeholder={t('fields.notes')}
            aria-label={t('fields.notes')}
            className="h-8 pl-7 text-sm"
            {...form.register('notes')}
          />
        </FieldIcon>
        <label className="flex h-8 cursor-pointer items-center gap-1.5 text-xs text-muted-foreground [grid-area:hist]">
          <Checkbox checked={isHistorical} onCheckedChange={(c) => form.setValue('is_historical', !!c)} />
          <History className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t('fields.historical')}</span>
        </label>
        {!isEdit && (
          <Button
            type="button"
            size="sm"
            variant={showAllocations ? 'secondary' : 'outline'}
            className="h-8 w-full gap-1.5 text-xs [grid-area:pend]"
            onClick={toggleAllocationsPanel}
            disabled={sortedPending.length === 0 || needsConversion}
            title={t('inline.selectPending')}
          >
            <ListChecks className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{t('inline.selectPending')}</span>
          </Button>
        )}
      </InlineEditorShell>
    </form>
  );
}

/**
 * Inline editor for an existing (structured) credit note. There's no "update credit note"
 * endpoint, so saving undoes the original (`CREDIT_NOTE_UNDO`) and creates a replacement
 * (`INVOICES_UPSERT`, `type: 'credit_note'`) against the same parent invoice with the
 * edited quantity/price/notes — the service itself isn't editable, since this note is
 * crediting one specific line.
 */
function CreditNoteInlineEditor({ row, userId, parentInvoiceId, sedeId, maxCreditable, onCancel, onSaved }: {
  row: LedgerRow;
  userId: string;
  parentInvoiceId: string;
  /** Sede of the parent invoice being credited — a credit note always inherits it. */
  sedeId?: string;
  /** What this note could total including its own current amount (about to be replaced) —
   *  i.e. `getMaxCreditableForInvoice(parentInvoiceId) + row's own current total`. */
  maxCreditable: number;
  onCancel: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const t = useTranslations('PatientLedger');
  const { toast } = useToast();
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<CreditNoteFormValues>({
    resolver: zodResolver(creditNoteSchema),
    defaultValues: {
      quantity: row.quantity || 1,
      unit_price: row.unitPrice || 0,
      notes: row.notes || '',
    },
  });
  const quantity = form.watch('quantity') || 0;
  const unitPrice = form.watch('unit_price') || 0;

  const onSubmit = async (values: CreditNoteFormValues) => {
    if (submitting || !row.invoiceId || !row.itemId || !row.serviceId) return;
    const total = values.quantity * values.unit_price;
    if (total > maxCreditable + 0.01) {
      const message = t('dialogs.creditNote.exceedsMax', { max: maxCreditable.toFixed(2) });
      form.setError('unit_price', { message });
      toast({ title: message, variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      const undoRes = await api.post(API_ROUTES.SALES.CREDIT_NOTE_UNDO, {}, undefined, { credit_note_id: row.invoiceId });
      if (Array.isArray(undoRes) && undoRes[0]?.code >= 400) throw new Error(undoRes[0]?.message);
      const res = await api.post(API_ROUTES.SALES.INVOICES_UPSERT, {
        user_id: userId,
        type: 'credit_note',
        parent_id: parentInvoiceId,
        sede_id: sedeId ? Number(sedeId) : undefined,
        currency: row.currency,
        total,
        notes: values.notes || '',
        is_sales: true,
        items: [{ service_id: row.serviceId, quantity: values.quantity, unit_price: values.unit_price, total }],
      });
      if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
      toast({ title: t('toasts.creditNoteUpdated') });
      await onSaved();
    } catch (e: any) {
      toast({ title: e?.message || t('toasts.creditNoteUpdateError'), variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const errors = form.formState.errors;
  const onInvalid = () => toast({ title: t('errors.requiredFields'), variant: 'destructive' });

  return (
    <form onSubmit={form.handleSubmit(onSubmit, onInvalid)}>
      <InlineEditorShell
        title={`${t('inline.edit')} ${t('docLine.creditNote')}`}
        controls={<EditorControls submitting={submitting} onCancel={onCancel} />}
        // Date and credited service are read-only; quantity · unit price → resulting total.
        layout="credit-note"
      >
        <FieldIcon icon={Calendar} className="[grid-area:date]">
          <span className="flex h-8 items-center pl-7 text-xs text-muted-foreground">{formatDisplayDate(row.date)}</span>
        </FieldIcon>
        <FieldIcon icon={Stethoscope} className="[grid-area:svc]">
          <span className="block h-8 truncate pl-7 text-sm leading-8">{row.label}</span>
        </FieldIcon>
        <FieldIcon icon={Hash} className="[grid-area:qty]">
          <Input
            type="number"
            min={1}
            aria-label={t('dialogs.creditNote.quantity')}
            aria-invalid={!!errors.quantity}
            className="h-8 pl-7 text-sm"
            {...form.register('quantity')}
          />
        </FieldIcon>
        <CurrencyAmountInput
          amount={form.watch('unit_price')}
          currency={row.currency}
          onAmountChange={(v) => form.setValue('unit_price', v, { shouldValidate: true })}
          currencyLocked
          ariaLabel={t('dialogs.creditNote.unitPrice')}
          amountInvalid={!!errors.unit_price}
          className="[grid-area:amt]"
        />
        <span className="flex h-8 items-center justify-end gap-1 whitespace-nowrap text-sm font-medium tabular-nums text-muted-foreground [grid-area:total]">
          = {currencySymbol(row.currency)}{fmtNumber2(round2(quantity * unitPrice))}
        </span>
        <FieldIcon icon={StickyNote} className="[grid-area:notes]">
          <Input
            placeholder={t('fields.notes')}
            aria-label={t('fields.notes')}
            className="h-8 pl-7 text-sm"
            {...form.register('notes')}
          />
        </FieldIcon>
      </InlineEditorShell>
    </form>
  );
}

export const PatientLedger = React.forwardRef<PatientLedgerHandle, PatientLedgerProps>(function PatientLedger({ userId, patientName, patientEmail, refreshTrigger, onPrintSummary, onViewStatement, hideToolbarActions, searchTerm: searchTermProp, dateRange: dateRangeProp, onDateRangeChange }: PatientLedgerProps, ref) {
  const t = useTranslations('PatientLedger');
  const helpScope = useHelpScope();
  const { toast } = useToast();
  const { user: operator } = useAuth();
  const clinicInfo = useClinicInfo();
  const { optionsFor } = useCurrencySettings();
  const { validateActiveSession, showCashSessionError } = useCashSessionValidation();
  const { hasPermission } = usePermissions();
  const { printQuote, printInvoice, printPayment, printCreditNote } = usePrintDocument();
  const [sortOrder, setSortOrder] = useFinanceSortOrder();
  const canInvoiceQuote = hasPermission(SALES_PERMISSIONS.INVOICES_CREATE) || hasPermission(SALES_PERMISSIONS.ORDERS_INVOICE_FROM_ORDER);
  const canConfirmQuote = hasPermission(SALES_PERMISSIONS.QUOTES_CONFIRM);
  const canCreatePaymentPerm = hasPermission(SALES_PERMISSIONS.PAYMENTS_CREATE);
  const canCreateQuote = hasPermission(SALES_PERMISSIONS.QUOTES_CREATE);
  const canCreateTreatment = hasPermission(SALES_PERMISSIONS.INVOICES_CREATE);
  const canCreateCreditNote = hasPermission(SALES_PERMISSIONS.INVOICES_CREATE);
  const canRevertInvoice = hasPermission(SALES_PERMISSIONS.INVOICES_DELETE);
  const canDeleteQuote = hasPermission(SALES_PERMISSIONS.QUOTES_DELETE);
  const canDeletePayment = hasPermission(SALES_PERMISSIONS.PAYMENTS_CREATE);
  const canDeleteCreditNote = hasPermission(SALES_PERMISSIONS.INVOICES_DELETE);
  const canEditQuote = hasPermission(SALES_PERMISSIONS.QUOTES_UPDATE);
  const canEditInvoice = hasPermission(SALES_PERMISSIONS.INVOICES_UPDATE);
  const canSendQuoteEmail = hasPermission(SALES_PERMISSIONS.QUOTES_SEND_EMAIL);
  const canSendInvoiceEmail = hasPermission(SALES_PERMISSIONS.INVOICES_SEND_EMAIL);
  const [isRevertingInvoice, setIsRevertingInvoice] = React.useState(false);
  const [isDeletingQuote, setIsDeletingQuote] = React.useState(false);
  const [isDeletingPayment, setIsDeletingPayment] = React.useState(false);
  const [isDeletingCreditNote, setIsDeletingCreditNote] = React.useState(false);
  const [isMarkingFinalized, setIsMarkingFinalized] = React.useState(false);
  /** Row whose document is currently being fetched + sent to the print dialog. */
  const [printingRowId, setPrintingRowId] = React.useState<string | null>(null);
  /** Document whose "Enviar" dialog is open — see `handleEmailRow`. */
  const [emailTarget, setEmailTarget] = React.useState<EmailDocumentTarget | null>(null);
  const [isUnmarkingFinalized, setIsUnmarkingFinalized] = React.useState(false);

  const [ledgerByCurrency, setLedgerByCurrency] = React.useState<Record<string, LedgerRow[]>>({});
  const [ledgerData, setLedgerData] = React.useState<PatientLedgerData | null>(null);
  const [currency, setCurrency] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  // A Cobro rápido saved for this patient from anywhere (header, actions menu…) also refreshes.
  const billingChangeVersion = useBillingChangeVersion(userId);
  const effectiveRefreshTrigger = (refreshTrigger ?? 0) + billingChangeVersion;
  const prevRefreshTrigger = React.useRef(effectiveRefreshTrigger);
  // Period filter — controllable by a host (the account-statement sheet renders the
  // picker in its header). Defaults to "Todo el tiempo" (undefined = no date filter).
  const [internalDateRange, setInternalDateRange] = React.useState<DateRange | undefined>(undefined);
  const isDateRangeControlled = onDateRangeChange !== undefined;
  const dateRange = isDateRangeControlled ? dateRangeProp : internalDateRange;
  const setDateRange = isDateRangeControlled ? onDateRangeChange : setInternalDateRange;

  const [billingQuote, setBillingQuote] = React.useState<Quote | null>(null);
  const [billingItemId, setBillingItemId] = React.useState<string | null>(null);
  const [creditNoteRow, setCreditNoteRow] = React.useState<LedgerRow | null>(null);
  /** Set instead of `creditNoteRow` when editing an existing credit note (as opposed to
   *  creating a new one against the invoice it targets) — see the shared dialog below. */
  const [editingCreditNoteRow, setEditingCreditNoteRow] = React.useState<LedgerRow | null>(null);
  const [isSubmittingCreditNote, setIsSubmittingCreditNote] = React.useState(false);

  // Inline editing state: `createDoc` drives the floating-bar → inline-create editor;
  // `selectedRowId` drives row selection (action bar with Facturar/Editar/Nota de
  // crédito/Eliminar); `editingItemRowId`/`editingPaymentRowId` swap a specific row's
  // static display for its inline editor, pre-filled, in place.
  const [createDoc, setCreateDoc] = React.useState<'quote' | 'invoice' | 'payment' | null>(null);
  const [selectedRowId, setSelectedRowId] = React.useState<string | null>(null);
  const [editingItemRowId, setEditingItemRowId] = React.useState<string | null>(null);
  const [editingPaymentRowId, setEditingPaymentRowId] = React.useState<string | null>(null);
  const [searchOpen, setSearchOpen] = React.useState(false);
  // Doc numbers to ring-highlight while a row's "linked documents" popover is open —
  // see `RowAllocationsPopover`. Cleared when the popover closes.
  const [highlightedDocNos, setHighlightedDocNos] = React.useState<Set<string> | null>(null);

  const load = React.useCallback(async (forceRefresh: boolean) => {
    if (!userId) return;
    setIsLoading(true);
    const data = await fetchPatientLedgerData(userId, { forceRefresh });
    setLedgerData(data);
    const grouped = buildPatientLedger(data);
    setLedgerByCurrency(grouped);
    // Prefer the currency already selected, else the clinic's configured default (even if
    // this patient has no rows in it yet), else whichever currency the data happens to have.
    setCurrency((prev) => {
      if (prev && grouped[prev]) return prev;
      if (clinicInfo?.currency) return clinicInfo.currency;
      return Object.keys(grouped)[0] || null;
    });
    setIsLoading(false);
  }, [userId, clinicInfo]);

  React.useEffect(() => {
    const forceRefresh = prevRefreshTrigger.current !== effectiveRefreshTrigger;
    prevRefreshTrigger.current = effectiveRefreshTrigger;
    void load(forceRefresh);
  }, [load, effectiveRefreshTrigger]);

  const handleManualRefresh = React.useCallback(() => { void load(true); }, [load]);

  // Las monedas que ofrece el filtro son las que la clínica tiene configuradas
  // —principal y, si la hay, secundaria—, tenga o no el paciente movimientos en
  // ellas: así el filtro sigue siendo usable (y toma bien su valor por defecto,
  // ver `load`) con un paciente sin registros.
  //
  // Solo se añade una tercera cuando la moneda activa no es ninguna de esas,
  // que es el caso de un registro guardado en otra ocasión con otra moneda: sin
  // ella el Select no podría representar su valor.
  // También se añade cualquier otra en la que el paciente tenga movimientos: si no,
  // no habría forma de llegar a ellos desde el filtro.
  const currencies = React.useMemo(
    () => Array.from(new Set([...optionsFor(currency), ...Object.keys(ledgerByCurrency)])),
    [optionsFor, currency, ledgerByCurrency],
  );
  const rows = React.useMemo(
    () => (currency ? ledgerByCurrency[currency] || [] : []),
    [currency, ledgerByCurrency],
  );

  // The active period's rows, prefixed with a synthetic "Saldo anterior" row when the
  // account has history before `dateRange.from` — see `splitLedgerByRange`.
  const rowsInRange = React.useMemo(
    () => (dateRange?.from && dateRange?.to ? splitLedgerByRange(rows, { from: dateRange.from, to: dateRange.to }) : rows),
    [rows, dateRange],
  );

  // Same split, applied to every currency — used by hosts (e.g. the print button) that
  // need a WYSIWYG snapshot of what's currently on screen, not just the active tab.
  const rowsInRangeByCurrency = React.useMemo(() => {
    if (!dateRange?.from || !dateRange?.to) return ledgerByCurrency;
    const range = { from: dateRange.from, to: dateRange.to };
    const result: Record<string, LedgerRow[]> = {};
    for (const [cur, curRows] of Object.entries(ledgerByCurrency)) {
      result[cur] = splitLedgerByRange(curRows, range);
    }
    return result;
  }, [ledgerByCurrency, dateRange]);

  const visibleLedger = React.useMemo<VisibleLedger>(
    () => ({ dateRange, rowsByCurrency: rowsInRangeByCurrency }),
    [dateRange, rowsInRangeByCurrency],
  );

  React.useImperativeHandle(ref, () => ({
    refresh: () => { void load(true); },
    getVisibleLedger: () => visibleLedger,
  }), [load, visibleLedger]);

  // What the currency filter is hiding. Counted over the whole account, not just the active
  // period: a forgotten date filter must not hide the notice too.
  const otherCurrencies = React.useMemo(
    () => Object.entries(ledgerByCurrency)
      .filter(([code, codeRows]) => code !== currency && codeRows.length > 0)
      .map(([code, codeRows]) => ({
        code,
        count: codeRows.length,
        balance: computeLedgerTotals(codeRows).finalBalance,
        outOfPeriod: !(rowsInRangeByCurrency[code] || []).some((r) => r.kind !== 'balance'),
      })),
    [ledgerByCurrency, rowsInRangeByCurrency, currency],
  );

  const createdToastExtra: CreatedToastExtra = (landedIn) => {
    // The currency on screen after the reload: `load` drops back to the clinic's when the
    // selected one has no rows.
    const viewed = currency && ledgerByCurrency[currency] ? currency : (clinicInfo?.currency || landedIn[0]);
    const saved = landedIn[0];
    if (!saved || landedIn.includes(viewed)) return {};
    return { description: t('otherCurrencies.savedElsewhere', { saved, viewed }) };
  };

  // Currency used by the inline create editor (ledger's own currency, else clinic default).
  const editorCurrency = currency || clinicInfo?.currency || getClinicCurrency();

  // Reset transient inline state whenever the underlying rows change (after a reload).
  const closeInline = React.useCallback(() => {
    setCreateDoc(null);
    setSelectedRowId(null);
    setEditingItemRowId(null);
    setEditingPaymentRowId(null);
    setEditingCreditNoteRow(null);
  }, []);
  const handleInlineSaved = React.useCallback(async () => { closeInline(); await load(true); }, [closeInline, load]);

  // ── Row actions ──────────────────────────────────────────────────────────────
  const handleInvoice = React.useCallback((row: LedgerRow) => {
    const quote = ledgerData?.quotes.find((q) => q.id === row.quoteId) || null;
    setBillingQuote(quote);
    setBillingItemId(row.itemId || null);
  }, [ledgerData]);

  // The max a new credit note can total for a given invoice: its total minus
  // whatever's already been credited against it (credit notes are `Invoice` rows
  // with `type: 'credit_note'` and `parent_id` pointing back to the original).
  const getMaxCreditableForInvoice = React.useCallback((invoiceId: string): number => {
    const invoice = ledgerData?.invoices.find((i) => i.id === invoiceId && (i.type || 'invoice') !== 'credit_note');
    if (!invoice) return 0;
    const alreadyCredited = (ledgerData?.invoices || [])
      .filter((i) => i.type === 'credit_note' && String(i.parent_id) === String(invoiceId))
      .reduce((sum, cn) => sum + (cn.total || 0), 0);
    return Math.max(0, Math.round(((invoice.total || 0) - alreadyCredited) * 100) / 100);
  }, [ledgerData]);

  const handleCreditNote = React.useCallback((row: LedgerRow) => {
    setCreditNoteRow(row);
  }, []);

  const handleEditCreditNote = React.useCallback((row: LedgerRow) => {
    setEditingCreditNoteRow(row);
  }, []);

  const [isMarkingEnCurso, setIsMarkingEnCurso] = React.useState(false);

  /**
   * Presupuesto → En curso, in one click: confirms the quote (if it isn't already) and
   * immediately bills its single line for the full amount. There's no intermediate
   * "confirmed but unbilled" resting state in this model — confirming always bills.
   */
  const handleMarkEnCurso = React.useCallback(async (row: LedgerRow) => {
    if (!row.quoteId || !row.itemId || !row.serviceId || isMarkingEnCurso) return;
    setIsMarkingEnCurso(true);
    try {
      const quoteStatus = (row.quoteStatus || '').toLowerCase();
      if (CONFIRMABLE_QUOTE_STATUSES.includes(quoteStatus)) {
        const confirmRes = await api.post(API_ROUTES.SALES.QUOTE_CONFIRM, {
          quote_number: row.quoteId,
          confirm_reject: 'confirm',
          is_sales: true,
          notes: '',
        });
        if (Array.isArray(confirmRes) && confirmRes[0]?.code >= 400) throw new Error(confirmRes[0]?.message);
      }

      const ordersRes: any = await api.get(API_ROUTES.SALES.QUOTES_ORDERS, { quote_id: row.quoteId, is_sales: 'true' });
      const orders = Array.isArray(ordersRes) ? ordersRes : (ordersRes?.orders || ordersRes?.data || ordersRes?.result || []);
      const orderId = orders[0]?.id;
      if (!orderId) throw new Error(t('toasts.markEnCursoError'));

      const billingQuery = {
        quote_id: Number(row.quoteId),
        user_id: userId,
        doctor_id: row.doctorId,
        currency: row.currency,
        invoice_date: toLocalISOString(new Date()),
        // Same default as a new treatment in this ledger (one month out) — without it the
        // billed invoice is saved with no due date at all.
        due_date: toLocalISOString(addMonths(new Date(), 1)),
        notes: '',
        items: [{
          quote_item_id: Number(row.itemId),
          service_id: Number(row.serviceId),
          step_names: [] as string[],
          amount: row.debe,
        }],
      };
      const invoiceRes: any = await api.post(API_ROUTES.SALES.ORDER_INVOICE, {
        order_id: String(orderId),
        is_sales: true,
        query: JSON.stringify(billingQuery),
      });
      if (invoiceRes?.error && invoiceRes?.code >= 400) throw new Error(invoiceRes.message);
      if (Array.isArray(invoiceRes) && invoiceRes[0]?.code >= 400) throw new Error(invoiceRes[0]?.message);

      toast({ title: t('toasts.markedEnCurso') });
      await load(true);
    } catch (e: any) {
      toast({ title: e?.message || t('toasts.markEnCursoError'), variant: 'destructive' });
      // If confirming the quote succeeded but billing it failed (e.g. ORDER_INVOICE
      // errored out), the quote is now left "confirmed" with an order behind it —
      // reload so `quoteStatus` reflects that. Otherwise the stale cached status
      // would let a retry call QUOTE_CONFIRM again on an already-confirmed quote,
      // inserting a second `orders` row for the same quote_id.
      await load(true);
    } finally {
      setIsMarkingEnCurso(false);
    }
  }, [userId, load, t, toast, isMarkingEnCurso]);

  /**
   * En curso → Finalizado: applies whatever of the patient's available credit fits (built
   * up via "Nuevo Pago", which now only ever creates a prepayment/credit — never applies
   * cash to an invoice directly), then forces the row's status to Finalizado regardless of
   * whether that covered the whole balance. This is a manual staff action — clicking
   * "Finalizado" means "treat this as finalized", not "only if the numbers happen to add
   * up" — so any gap not covered by credit is left uncollected rather than blocking the
   * status change. The force itself goes through `INVOICE_PAYMENT_STATE_SET`, which only
   * touches `invoices.payment_state` (not `paid_amount`) — see
   * `docs/finalizado-manual-tratamiento.md`.
   */
  const handleMarkFinalized = React.useCallback(async (row: LedgerRow) => {
    if (!row.invoiceId || isMarkingFinalized) return;
    setIsMarkingFinalized(true);
    try {
      const validation = await validateActiveSession();
      if (!validation.isValid) {
        showCashSessionError(validation.error);
        return;
      }

      const alreadyApplied = (ledgerData?.payments || [])
        .filter((p) => p.invoice_id === row.invoiceId)
        .reduce((sum, p) => sum + Math.abs(Number(p.amount_applied ?? p.amount ?? 0)), 0);
      const remaining = round2(row.debe - alreadyApplied);

      let stillPending = 0;
      if (remaining > 0.005) {
        const creditsRes: any = await api.get(API_ROUTES.USER_CREDIT, { user_id: userId });
        const credits = (Array.isArray(creditsRes) ? creditsRes : [])
          .filter((c: any) => c && c.source_id && (c.currency || row.currency) === row.currency && parseFloat(c.available_balance) > 0.005);
        const totalAvailable = round2(credits.reduce((sum: number, c: any) => sum + parseFloat(c.available_balance), 0));

        if (totalAvailable > 0.005) {
          const amountToApply = round2(Math.min(totalAvailable, remaining));
          await postCreditAllocation({ userId, patientName, patientEmail, operator, row, amount: amountToApply, credits, sessionId: validation.sessionId });
          stillPending = round2(remaining - amountToApply);
        } else {
          stillPending = remaining;
        }
      }

      const stateRes = await api.post(API_ROUTES.SALES.INVOICE_PAYMENT_STATE_SET, {
        invoice_id: Number(row.invoiceId),
        payment_state: 'paid',
      });
      const stateResult = Array.isArray(stateRes) ? stateRes[0] : stateRes;
      if (stateResult?.error || (typeof stateResult?.code === 'number' && stateResult.code >= 400)) {
        throw new Error(stateResult?.message);
      }

      toast({
        title: t('toasts.itemFinalized'),
        description: stillPending > 0.005 ? t('toasts.itemFinalizedManualDesc', { pending: fmtAmountZero(stillPending, row.currency) }) : undefined,
      });
      await load(true);
    } catch (e: any) {
      toast({ title: e?.message || t('toasts.itemFinalizeError'), variant: 'destructive' });
    } finally {
      setIsMarkingFinalized(false);
    }
  }, [userId, patientName, patientEmail, ledgerData, load, t, toast, isMarkingFinalized, validateActiveSession, showCashSessionError, operator]);

  /**
   * Finalizado → En curso: undoes every real payment transaction applied to this invoice
   * (if any — a "Finalizado" forced with no credit behind it has none), then always forces
   * `payment_state` back to `unpaid` via `INVOICE_PAYMENT_STATE_SET`. That force is needed
   * regardless of whether anything was undone: since `handleMarkFinalized` can finalize a
   * row purely by force (no real payment created), there may be nothing to revert here, and
   * without the force the row would just stay stuck on Finalizado forever.
   */
  const handleUnmarkFinalized = React.useCallback(async (row: LedgerRow) => {
    if (!row.invoiceId || isUnmarkingFinalized) return;
    setIsUnmarkingFinalized(true);
    try {
      const payments = (ledgerData?.payments || []).filter((p) => p.invoice_id === row.invoiceId);
      for (const p of payments) {
        const res = await api.post(API_ROUTES.SALES.PAYMENT_UNDO, {}, undefined, {
          transaction_id: p.id,
          transaction_type: p.transaction_type,
        });
        if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
      }

      const stateRes = await api.post(API_ROUTES.SALES.INVOICE_PAYMENT_STATE_SET, {
        invoice_id: Number(row.invoiceId),
        payment_state: 'unpaid',
      });
      const stateResult = Array.isArray(stateRes) ? stateRes[0] : stateRes;
      if (stateResult?.error || (typeof stateResult?.code === 'number' && stateResult.code >= 400)) {
        throw new Error(stateResult?.message);
      }

      toast({ title: t('toasts.itemUnfinalized') });
      await load(true);
    } catch (e: any) {
      toast({ title: e?.message || t('toasts.itemUnfinalizeError'), variant: 'destructive' });
    } finally {
      setIsUnmarkingFinalized(false);
    }
  }, [ledgerData, load, t, toast, isUnmarkingFinalized]);

  const [confirmAction, setConfirmAction] = React.useState<{ row: LedgerRow; type: 'quote' | 'payment' | 'creditNote' | 'revertInvoice' | 'deleteInvoice' | 'deleteInvoiceAndQuote' } | null>(null);

  /** Status control's "Presupuesto" option — only reachable for a quote-backed invoice
   *  (revert it back to its still-alive, unbilled quote via INVOICE_UNDO). */
  const handleRevertInvoice = React.useCallback((row: LedgerRow) => {
    setConfirmAction({ row, type: 'revertInvoice' });
  }, []);

  /** The "…" menu's "Eliminar" — for any billed document (En curso or Finalizado),
   *  regardless of whether it has a quote behind it. A standalone invoice is simply
   *  deleted (INVOICE_UNDO); a quote-backed one is deleted along with its quote, since
   *  deleting here means the whole document is gone, not reverted to a live presupuesto. */
  const handleDeleteInvoice = React.useCallback((row: LedgerRow) => {
    setConfirmAction({ row, type: row.quoteId ? 'deleteInvoiceAndQuote' : 'deleteInvoice' });
  }, []);

  const handleDeleteQuote = React.useCallback((row: LedgerRow) => {
    setConfirmAction({ row, type: 'quote' });
  }, []);

  const handleDeletePayment = React.useCallback((row: LedgerRow) => {
    setConfirmAction({ row, type: 'payment' });
  }, []);

  const handleDeleteCreditNote = React.useCallback((row: LedgerRow) => {
    setConfirmAction({ row, type: 'creditNote' });
  }, []);

  const isConfirmActionBusy = isRevertingInvoice || isDeletingQuote || isDeletingPayment || isDeletingCreditNote;

  const handleConfirmAction = React.useCallback(async () => {
    if (!confirmAction) return;
    const { row, type } = confirmAction;
    if (type === 'revertInvoice' || type === 'deleteInvoice') {
      if (!row.invoiceId || isRevertingInvoice) return;
      setIsRevertingInvoice(true);
      try {
        const res = await api.post(API_ROUTES.SALES.INVOICE_UNDO, {}, undefined, { invoice_id: row.invoiceId });
        if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
        toast({ title: t(type === 'deleteInvoice' ? 'toasts.invoiceDeleted' : 'toasts.invoiceReverted') });
        setConfirmAction(null);
        await load(true);
      } catch (e: any) {
        toast({ title: e?.message || t(type === 'deleteInvoice' ? 'toasts.invoiceDeleteError' : 'toasts.invoiceRevertError'), variant: 'destructive' });
      } finally {
        setIsRevertingInvoice(false);
      }
    } else if (type === 'deleteInvoiceAndQuote') {
      // Deleting a quote-backed document entirely: revert the invoice back to its quote
      // first (INVOICE_UNDO), then delete that now-unbilled quote (QUOTE_UNDO) — same two
      // primitives the app already exposes separately, just chained into one action.
      if (!row.invoiceId || !row.quoteId || isRevertingInvoice) return;
      setIsRevertingInvoice(true);
      try {
        const revertRes = await api.post(API_ROUTES.SALES.INVOICE_UNDO, {}, undefined, { invoice_id: row.invoiceId });
        if (Array.isArray(revertRes) && revertRes[0]?.code >= 400) throw new Error(revertRes[0]?.message);
        const deleteRes = await api.post(API_ROUTES.SALES.QUOTE_UNDO, {}, undefined, { quote_id: row.quoteId });
        if (Array.isArray(deleteRes) && deleteRes[0]?.code >= 400) throw new Error(deleteRes[0]?.message);
        toast({ title: t('toasts.invoiceDeleted') });
        setConfirmAction(null);
        await load(true);
      } catch (e: any) {
        toast({ title: e?.message || t('toasts.invoiceDeleteError'), variant: 'destructive' });
      } finally {
        setIsRevertingInvoice(false);
      }
    } else if (type === 'quote') {
      if (!row.quoteId || isDeletingQuote) return;
      setIsDeletingQuote(true);
      try {
        const res = await api.post(API_ROUTES.SALES.QUOTE_UNDO, {}, undefined, { quote_id: row.quoteId });
        if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
        toast({ title: t('toasts.quoteDeleted') });
        setConfirmAction(null);
        await load(true);
      } catch (e: any) {
        toast({ title: e?.message || t('toasts.quoteDeleteError'), variant: 'destructive' });
      } finally {
        setIsDeletingQuote(false);
      }
    } else if (type === 'payment') {
      if (!row.paymentId || !row.transactionType || isDeletingPayment) return;
      setIsDeletingPayment(true);
      try {
        const res = await api.post(API_ROUTES.SALES.PAYMENT_UNDO, {}, undefined, {
          transaction_id: row.paymentId,
          transaction_type: row.transactionType,
        });
        if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
        toast({ title: t('toasts.paymentDeleted') });
        setConfirmAction(null);
        await load(true);
      } catch (e: any) {
        toast({ title: e?.message || t('toasts.paymentDeleteError'), variant: 'destructive' });
      } finally {
        setIsDeletingPayment(false);
      }
    } else {
      if (!row.invoiceId || isDeletingCreditNote) return;
      setIsDeletingCreditNote(true);
      try {
        const res = await api.post(API_ROUTES.SALES.CREDIT_NOTE_UNDO, {}, undefined, { credit_note_id: row.invoiceId });
        if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
        toast({ title: t('toasts.creditNoteDeleted') });
        setConfirmAction(null);
        await load(true);
      } catch (e: any) {
        toast({ title: e?.message || t('toasts.creditNoteDeleteError'), variant: 'destructive' });
      } finally {
        setIsDeletingCreditNote(false);
      }
    }
  }, [confirmAction, isRevertingInvoice, isDeletingQuote, isDeletingPayment, isDeletingCreditNote, load, t, toast]);

  const creditNoteForm = useForm<CreditNoteFormValues>({ resolver: zodResolver(creditNoteSchema) });
  React.useEffect(() => {
    if (!creditNoteRow) return;
    creditNoteForm.reset({
      quantity: creditNoteRow.quantity || 1,
      unit_price: creditNoteRow.unitPrice || 0,
      notes: '',
    });
  }, [creditNoteRow, creditNoteForm]);

  const handleSubmitCreditNote = async (values: CreditNoteFormValues) => {
    if (!creditNoteRow?.invoiceId || !creditNoteRow.serviceId) return;
    const total = values.quantity * values.unit_price;
    const maxCreditable = getMaxCreditableForInvoice(creditNoteRow.invoiceId);
    if (total > maxCreditable + 0.01) {
      creditNoteForm.setError('unit_price', {
        message: t('dialogs.creditNote.exceedsMax', { max: maxCreditable.toFixed(2) }),
      });
      return;
    }
    setIsSubmittingCreditNote(true);
    try {
      const parentInvoiceForCreditNote = ledgerData?.invoices.find((i) => i.id === creditNoteRow.invoiceId);
      const res = await api.post(API_ROUTES.SALES.INVOICES_UPSERT, {
        user_id: userId,
        type: 'credit_note',
        parent_id: creditNoteRow.invoiceId,
        sede_id: parentInvoiceForCreditNote?.sede_id ? Number(parentInvoiceForCreditNote.sede_id) : undefined,
        currency: creditNoteRow.currency,
        total,
        notes: values.notes || '',
        is_sales: true,
        items: [{
          service_id: creditNoteRow.serviceId,
          quantity: values.quantity,
          unit_price: values.unit_price,
          total,
        }],
      });
      if (Array.isArray(res) && res[0]?.code >= 400) throw new Error(res[0]?.message);
      toast({ title: t('toasts.creditNoteCreated') });
      setCreditNoteRow(null);
      await load(true);
    } catch (e: any) {
      toast({ title: e?.message || t('toasts.creditNoteError'), variant: 'destructive' });
    } finally {
      setIsSubmittingCreditNote(false);
    }
  };

  const renderStatusCell = React.useCallback((row: LedgerRow) => {
    if (row.kind === 'payment') {
      return <Badge variant="info" className={STATUS_BADGE_CLASS}>{t('status.pago')}</Badge>;
    }
    if (row.status === 'notaCredito') {
      return <Badge variant={STATUS_VARIANT.notaCredito} className={STATUS_BADGE_CLASS}>{t('status.notaCredito')}</Badge>;
    }
    if (!row.status) return null;
    return (
      <LedgerRowStatusControl
        row={row}
        canSetEnCurso={canConfirmQuote}
        canSetFinalizado={canCreatePaymentPerm}
        canRevertToEnCurso={canDeletePayment}
        canRevertToPresupuesto={canRevertInvoice}
        busy={isMarkingEnCurso || isMarkingFinalized || isUnmarkingFinalized || isRevertingInvoice}
        onSetEnCurso={handleMarkEnCurso}
        onSetFinalizado={handleMarkFinalized}
        onRevertToEnCurso={handleUnmarkFinalized}
        onRevertToPresupuesto={handleRevertInvoice}
        t={t}
      />
    );
  }, [t, canConfirmQuote, canCreatePaymentPerm, canDeletePayment, canRevertInvoice, isMarkingEnCurso, isMarkingFinalized, isUnmarkingFinalized, isRevertingInvoice, handleMarkEnCurso, handleMarkFinalized, handleUnmarkFinalized, handleRevertInvoice]);

  /** Routes a selected row's "Eliminar" to the right existing delete handler by kind. */
  const handleDeleteRow = React.useCallback((row: LedgerRow) => {
    if (row.kind === 'payment') return handleDeletePayment(row);
    if (row.status === 'notaCredito') return handleDeleteCreditNote(row);
    if (row.status === 'presupuestado') return handleDeleteQuote(row);
    return handleDeleteInvoice(row);
  }, [handleDeletePayment, handleDeleteCreditNote, handleDeleteQuote, handleDeleteInvoice]);

  /**
   * Prints the document behind a selected row, reusing the same `usePrintDocument`
   * flows the rest of the app uses (quotes/invoices page, cobro rápido wizard): the
   * row is resolved back to its Quote/Invoice/CreditNote/Payment from `ledgerData`
   * and handed to the matching printer, which fetches its lines and opens the
   * browser print dialog with the configured template.
   */
  const handlePrintRow = React.useCallback(async (row: LedgerRow) => {
    if (printingRowId) return;
    setPrintingRowId(row.id);
    try {
      if (row.kind === 'payment') {
        const payment = findRowPayment(ledgerData?.payments, row);
        if (!payment) throw new Error('not_found');
        await printPayment(payment, true);
      } else if (row.status === 'presupuestado') {
        const quote = ledgerData?.quotes.find((q) => q.id === row.quoteId);
        if (!quote) throw new Error('not_found');
        await printQuote(quote, true);
      } else {
        const invoice = ledgerData?.invoices.find((i) => i.id === row.invoiceId);
        if (!invoice) throw new Error('not_found');
        if (row.status === 'notaCredito') {
          await printCreditNote(invoice as CreditNote, true);
        } else {
          await printInvoice(invoice, true);
        }
      }
    } catch {
      toast({ title: t('toasts.printError'), variant: 'destructive' });
    } finally {
      setPrintingRowId(null);
    }
  }, [printingRowId, ledgerData, printPayment, printQuote, printInvoice, printCreditNote, toast, t]);

  /**
   * Opens the "Enviar" dialog for the whole document behind a selected row (the same one
   * "Imprimir" prints) — a quote/invoice row is usually one item of it. Recipients default
   * to the document's email, falling back to the patient's.
   */
  const handleEmailRow = React.useCallback((row: LedgerRow) => {
    let target: EmailDocumentTarget | null = null;
    if (row.kind === 'payment') {
      const payment = findRowPayment(ledgerData?.payments, row);
      if (payment) {
        target = {
          request: { type: 'payment', payment, isSales: true },
          id: payment.id,
          docNo: payment.doc_no || payment.payment_doc_no,
          defaultEmails: payment.userEmail || patientEmail,
        };
      }
    } else if (row.status === 'presupuestado') {
      const quote = ledgerData?.quotes.find((q) => q.id === row.quoteId);
      if (quote) {
        target = {
          request: { type: 'quote', quote, isSales: true },
          id: quote.id,
          docNo: quote.doc_no,
          defaultEmails: quote.userEmail || patientEmail,
        };
      }
    } else {
      const invoice = ledgerData?.invoices.find((i) => i.id === row.invoiceId);
      if (invoice) {
        target = {
          request: row.status === 'notaCredito'
            ? { type: 'credit_note', creditNote: invoice as CreditNote, isSales: true }
            : { type: 'invoice', invoice, isSales: true },
          id: invoice.id,
          docNo: invoice.doc_no,
          defaultEmails: invoice.userEmail || patientEmail,
        };
      }
    }
    if (!target) {
      toast({ title: t('toasts.emailNotFound'), variant: 'destructive' });
      return;
    }
    setSelectedRowId(null);
    setEmailTarget(target);
  }, [ledgerData, patientEmail, toast, t]);

  /** Centered action buttons shown attached under a selected row — the same actions the
   *  old "…" menu held (custom invoice, credit note, delete), plus a Cancelar to deselect.
   *  Returns a fragment; the row's merged card container provides border/background. */
  /** Qué se puede hacer con una fila (lo usan la barra de acciones y la voz). */
  const rowCapabilities = React.useCallback((row: LedgerRow) => {
    const isUnbilledQuoteItem = row.kind === 'item' && row.status === 'presupuestado';
    const isInvoiceItem = row.kind === 'item' && !!row.status && row.status !== 'presupuestado' && row.status !== 'notaCredito';
    const isPayment = row.kind === 'payment';
    const isCreditNote = row.kind === 'item' && row.status === 'notaCredito';
    const quoteStatus = (row.quoteStatus || '').toLowerCase();
    const showInvoice = isUnbilledQuoteItem && INVOICEABLE_QUOTE_STATUSES.includes(quoteStatus) && canInvoiceQuote;
    const showCreateCreditNote = isInvoiceItem && !!row.invoiceId && getMaxCreditableForInvoice(row.invoiceId) > 0.005 && canCreateCreditNote;
    // A billed treatment with payments/allocations already against it (parcial/pagado)
    // edits through INVOICE_ITEMS_EDIT_WITH_REALLOCATION instead of the whole-invoice
    // resend — see QuoteInvoiceInlineEditor's editKind — so it's just as editable as an
    // unpaid one now.
    const showEditItem =
      (isUnbilledQuoteItem && canEditQuote) ||
      (isInvoiceItem && canEditInvoice);
    // Payments with allocations now edit through PAYMENT_EDIT_WITH_REALLOCATION (which
    // releases and re-applies them FIFO), same as pure prepayments/credit — see
    // PaymentInlineEditor's editKind. Allocation rows stay excluded: they're derived
    // bookkeeping, and the payment they come from is edited from its own row.
    const showEditPayment = isPayment && row.transactionType === 'direct_payment' && canCreatePaymentPerm;
    // Only structured credit notes (with their own itemId/serviceId) carry enough
    // information to be resent on edit; the rare lump-sum ones stay delete-only.
    const showEditCreditNote = isCreditNote && !!row.itemId && !!row.serviceId && canCreateCreditNote;
    // Printing reuses the app-wide document printers, so a row only offers it when it
    // still resolves to a real document in `ledgerData`.
    const showPrint = row.kind === 'payment'
      ? !!row.paymentId
      : row.status === 'presupuestado'
        ? !!row.quoteId
        : !!row.invoiceId;
    // Same documents as Imprimir, gated by each kind's send permission. Credit-note
    // allocations are derived bookkeeping, not a receipt anyone was handed, so they don't
    // offer it (they're not editable either — see showEditPayment).
    const showEmail = showPrint && (
      isPayment
        ? row.transactionType !== 'credit_note_allocation'
        : row.status === 'presupuestado' ? canSendQuoteEmail : canSendInvoiceEmail
    );
    const canDelete =
      (isUnbilledQuoteItem && canDeleteQuote) ||
      (isPayment && canDeletePayment) ||
      (isCreditNote && canDeleteCreditNote) ||
      (isInvoiceItem && canRevertInvoice);
    return { showInvoice, showCreateCreditNote, showEditItem, showEditPayment, showEditCreditNote, showPrint, showEmail, canDelete };
  }, [canInvoiceQuote, canCreateCreditNote, canEditQuote, canEditInvoice, canCreatePaymentPerm, canSendQuoteEmail, canSendInvoiceEmail, canDeleteQuote, canDeletePayment, canDeleteCreditNote, canRevertInvoice, getMaxCreditableForInvoice]);

  const renderSelectionActions = React.useCallback((row: LedgerRow) => {
    const { showInvoice, showCreateCreditNote, showEditItem, showEditPayment, showEditCreditNote, showPrint, showEmail, canDelete } = rowCapabilities(row);
    return (
      <>
        {showInvoice && (
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => handleInvoice(row)}>
            <FileText className="h-3.5 w-3.5" />{t('actions.invoiceCustom')}
          </Button>
        )}
        {showEditItem && (
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setSelectedRowId(null); setEditingItemRowId(row.id); }}>
            <Pencil className="h-3.5 w-3.5" />{t('actions.edit')}
          </Button>
        )}
        {showEditPayment && (
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setSelectedRowId(null); setEditingPaymentRowId(row.id); }}>
            <Pencil className="h-3.5 w-3.5" />{t('actions.edit')}
          </Button>
        )}
        {showEditCreditNote && (
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setSelectedRowId(null); handleEditCreditNote(row); }}>
            <Pencil className="h-3.5 w-3.5" />{t('actions.edit')}
          </Button>
        )}
        {showCreateCreditNote && (
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => handleCreditNote(row)}>
            <FileMinus className="h-3.5 w-3.5" />{t('actions.creditNote')}
          </Button>
        )}
        {showPrint && (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-xs"
            disabled={printingRowId === row.id}
            onClick={() => { void handlePrintRow(row); }}
          >
            {printingRowId === row.id
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <Printer className="h-3.5 w-3.5" />}
            {t('actions.print')}
          </Button>
        )}
        {showEmail && (
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => handleEmailRow(row)}>
            <Send className="h-3.5 w-3.5" />{t('actions.sendEmail')}
          </Button>
        )}
        {canDelete && (
          <Button size="sm" variant="outline" className="gap-1.5 text-xs text-destructive hover:text-destructive" onClick={() => handleDeleteRow(row)}>
            <Trash2 className="h-3.5 w-3.5" />{t('inline.delete')}
          </Button>
        )}
        <Button size="sm" variant="ghost" className="text-xs" onClick={() => setSelectedRowId(null)}>
          {t('inline.cancel')}
        </Button>
      </>
    );
  }, [rowCapabilities, handleInvoice, handleCreditNote, handleEditCreditNote, handleDeleteRow, handlePrintRow, handleEmailRow, printingRowId, t]);

  // Search may be controlled by a host (the sheet renders the search box in its header);
  // otherwise the ledger keeps its own state and shows an expandable search in the toolbar.
  const [internalSearch, setInternalSearch] = React.useState('');
  const isSearchControlled = searchTermProp !== undefined;
  const search = isSearchControlled ? searchTermProp! : internalSearch;
  const filteredRows = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rowsInRange;
    // The opening-balance row is a summary anchor, not a searchable document — a search
    // term never hides it, so "before this period" context stays visible either way.
    return rowsInRange.filter((row) => row.kind === 'balance' || row.label.toLowerCase().includes(term) || (row.docNo || '').toLowerCase().includes(term));
  }, [rowsInRange, search]);
  // Rows stay chronological for the running balance, totals and the printed snapshot; only
  // the on-screen list flips for "newest first" (the opening-balance row then sits last,
  // still next to the oldest movement it precedes).
  const displayRows = React.useMemo(
    () => (sortOrder === 'newest-first' ? [...filteredRows].reverse() : filteredRows),
    [filteredRows, sortOrder],
  );

  // Column totals for the footer, scoped to the active period. The final balance is the last
  // running balance (positive = debt, negative = credit in favour) — already the account's
  // true balance as of the period end, not a period-only delta.
  const totals = React.useMemo(() => computeLedgerTotals(rowsInRange), [rowsInRange]);

  // `invoiceId -> doc_no`, used to label a direct payment's own invoice in the allocations
  // popover (see `RowAllocationsPopover`).
  const invoiceDocNoById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const i of ledgerData?.invoices || []) {
      map.set(i.id, i.doc_no || i.invoice_doc_no || i.id);
    }
    return map;
  }, [ledgerData]);

  // `doc_no -> "Service A, Service B"`, so a payment's allocations popover can show what
  // was actually paid for instead of a bare invoice number — same fallback order as the
  // ledger row label itself (`buildPatientLedger`) for invoices with no item breakdown.
  const serviceLabelByDocNo = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const i of ledgerData?.invoices || []) {
      const docNo = i.doc_no || i.invoice_doc_no || i.id;
      const names = (ledgerData?.invoiceItemsByInvoice[i.id] || []).map((it) => it.service_name).filter(Boolean);
      map.set(docNo, names.length > 0 ? names.join(', ') : (i.notes || i.invoice_ref || docNo));
    }
    return map;
  }, [ledgerData]);

  // Invoices with an outstanding balance — offered as targets for a payment's allocations.
  const pendingInvoices = React.useMemo<PendingInvoiceLite[]>(() => {
    return (ledgerData?.invoices || [])
      .filter((i) => (i.type || 'invoice') !== 'credit_note')
      .map((i) => ({
        id: i.id,
        docNo: i.doc_no || i.invoice_doc_no || i.id,
        date: i.createdAt,
        pending: round2((i.total || 0) - (i.paid_amount || 0)),
        currency: i.currency || getClinicCurrency(),
      }))
      .filter((p) => p.pending > 0.005);
  }, [ledgerData]);

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { if (searchOpen) searchInputRef.current?.focus(); }, [searchOpen]);

  // Land on the most recent activity: once this patient's ledger first finishes loading (or
  // the display order changes), scroll to the end for "newest last" — mirrors how a bank
  // statement opens on the latest movement — or to the top for "newest first". Only fires
  // once per `userId`/order so it doesn't fight the user's own scroll position on later
  // refreshes/filter changes.
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const hasScrolledToEndRef = React.useRef(false);
  React.useEffect(() => { hasScrolledToEndRef.current = false; }, [userId, sortOrder]);
  React.useEffect(() => {
    if (isLoading || hasScrolledToEndRef.current || displayRows.length === 0) return;
    hasScrolledToEndRef.current = true;
    const el = scrollContainerRef.current;
    if (!el) return;
    requestAnimationFrame(() => { el.scrollTop = sortOrder === 'newest-first' ? 0 : el.scrollHeight; });
  }, [isLoading, displayRows, sortOrder]);

  const toolbar = (
    <div data-help-id={composeHelpId(helpScope, 'section', 'ledger-toolbar')} className="flex flex-wrap items-center gap-2">
      {!isDateRangeControlled && <DateRangePresets value={dateRange} onChange={setDateRange} allowAllTime />}
      {!isSearchControlled && (
        <div className="flex items-center">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 shrink-0 p-0"
            onClick={() => { if (searchOpen && internalSearch) setInternalSearch(''); setSearchOpen((v) => !v); }}
            title={t('search')}
          >
            <Search className="h-3.5 w-3.5" />
          </Button>
          <Input
            ref={searchInputRef}
            value={internalSearch}
            onChange={(e) => setInternalSearch(e.target.value)}
            onBlur={() => { if (!internalSearch) setSearchOpen(false); }}
            placeholder={t('search')}
            className={cn(
              'h-8 text-xs transition-all duration-200',
              searchOpen ? 'ml-1 w-48 opacity-100' : 'w-0 border-0 p-0 opacity-0',
            )}
            tabIndex={searchOpen ? 0 : -1}
          />
        </div>
      )}
      {onViewStatement && (
        <Button data-help-id={composeHelpId(helpScope, 'btn', 'ledger-statement')} size="sm" variant="ghost" className="gap-1.5 text-xs" onClick={onViewStatement}>
          <ScrollText className="h-3.5 w-3.5" />{t('viewStatement')}
        </Button>
      )}
      <Select value={currency ?? undefined} onValueChange={setCurrency}>
        <SelectTrigger className="h-8 w-24 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          {currencies.map((c) => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}
        </SelectContent>
      </Select>
      <FinanceSortOrderToggle value={sortOrder} onChange={setSortOrder} compact />
      {!hideToolbarActions && (
        <div className="ml-auto flex items-center gap-1">
          {onPrintSummary && (
            /* Hand the host the on-screen snapshot so the PDF honours the active period
               filter instead of re-fetching the whole statement. */
            <Button data-help-id={composeHelpId(helpScope, 'btn', 'ledger-print')} size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => onPrintSummary(visibleLedger)}>
              <Printer className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={handleManualRefresh}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );

  const ledgerRootRef = React.useRef<HTMLDivElement | null>(null);
  // Voz: el estado de cuenta (commands/ledger.ts): moneda, orden, período, altas, saldo y lo que
  // se hace con cada fila (facturar, editar, nota de crédito, imprimir, enviar, eliminar, estado).
  useVoiceScreen(['ledger']);
  const voiceRows: LedgerVoiceRow[] = displayRows.filter((r) => r.kind !== 'balance').map((r) => {
    const c = rowCapabilities(r);
    const state = r.kind === 'item' && r.status && r.status !== 'notaCredito' ? getLedgerItemState(r) : null;
    return {
      id: r.id, date: r.date, kind: r.kind as 'item' | 'payment', label: r.label, docNo: r.docNo, quoteDocNo: r.quoteDocNo, status: r.status,
      debe: r.debe, haber: r.haber, balance: r.runningBalance,
      can: {
        invoice: c.showInvoice, edit: c.showEditItem || c.showEditPayment || c.showEditCreditNote, creditNote: c.showCreateCreditNote,
        print: c.showPrint, email: c.showEmail, remove: c.canDelete,
        enCurso: state === 'presupuesto' && canConfirmQuote, finalizado: state === 'enCurso' && canCreatePaymentPerm,
        toEnCurso: state === 'finalizado' && canDeletePayment, toPresupuesto: state === 'enCurso' && isFromQuote(r) && !!r.quoteId && canRevertInvoice,
      },
    };
  });
  useVoiceBridge<LedgerVoiceBridge>('ledger', {
    patientName: patientName ?? '',
    currency,
    currencies,
    setCurrency: (c) => setCurrency(c),
    sortOrder,
    setSortOrder,
    setDateRange: setDateRange ? (from, to) => setDateRange({ from, to }) : null,
    clearDateRange: setDateRange ? () => setDateRange(undefined) : null,
    search: isSearchControlled ? null : (text) => { setSearchOpen(true); setInternalSearch(text); },
    rows: voiceRows,
    totals: { debe: totals.totalDebe, haber: totals.totalHaber, balance: totals.finalBalance },
    create: {
      quote: canCreateQuote ? () => { setSelectedRowId(null); setCreateDoc('quote'); } : null,
      treatment: canCreateTreatment ? () => { setSelectedRowId(null); setCreateDoc('invoice'); } : null,
      payment: canCreatePaymentPerm ? () => { setSelectedRowId(null); setCreateDoc('payment'); } : null,
    },
    select: (rowId) => setSelectedRowId(rowId),
    act: (rowId, action) => {
      const row = displayRows.find((r) => r.id === rowId);
      if (!row) return;
      if (action === 'invoice') handleInvoice(row);
      else if (action === 'edit') {
        setSelectedRowId(null);
        if (row.kind === 'payment') setEditingPaymentRowId(row.id);
        else if (row.status === 'notaCredito') handleEditCreditNote(row);
        else setEditingItemRowId(row.id);
      } else if (action === 'creditNote') handleCreditNote(row);
      else if (action === 'print') void handlePrintRow(row);
      else if (action === 'email') handleEmailRow(row);
      else if (action === 'remove') handleDeleteRow(row);
      else if (action === 'enCurso') void handleMarkEnCurso(row);
      else if (action === 'finalizado') void handleMarkFinalized(row);
      else if (action === 'toEnCurso') void handleUnmarkFinalized(row);
      else if (action === 'toPresupuesto') handleRevertInvoice(row);
    },
    refresh: () => { void load(true); },
    editing: !!createDoc || !!editingItemRowId || !!editingPaymentRowId || !!editingCreditNoteRow || !!creditNoteRow,
    root: () => ledgerRootRef.current,
  });

  if (isLoading) {
    return (
      <div className="space-y-4 pt-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  return (
    <>
      <Card ref={ledgerRootRef} className="h-full flex flex-col min-h-0">
        <CardContent className="patient-ledger-container flex-1 flex flex-col min-h-0 gap-3 p-4">
          {toolbar}

          {otherCurrencies.length > 0 && currency && (
            <div
              role="status"
              data-help-id={composeHelpId(helpScope, 'section', 'ledger-other-currencies')}
              className="flex shrink-0 items-start gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200"
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {t('otherCurrencies.viewing', { currency })}{' '}
                {otherCurrencies.map(({ code, count, balance, outOfPeriod }) => (
                  t('otherCurrencies.summary', { count, currency: code, balance: fmtAmountZero(balance, code) })
                  + (outOfPeriod ? ` ${t('otherCurrencies.outOfPeriod')}` : '')
                )).join('; ')}
              </span>
            </div>
          )}

          {/* Below a ~690px *panel* width (a container query on `patient-ledger-container`
              above, not the viewport — the sidebar routinely leaves this panel narrow even
              on a wide window) the rows switch to a stacked card layout, so the sticky
              header and the columns' fixed min-width only kick in above that. While the
              create editor is open the list keeps a minimum height, so the editor (which
              scrolls instead) can't squeeze it out of view on a short panel. */}
          <div ref={scrollContainerRef} data-help-id={composeHelpId(helpScope, 'section', 'ledger')} className={cn('min-h-0 flex-1 overflow-auto', createDoc !== null && 'min-h-[7.5rem]')}>
            {/* px-2 gives the selected-row ring room so it isn't clipped by the scroll
                container's edges; header and rows share the padding so columns stay aligned. */}
            <div className="patient-ledger-row-min-w w-full px-2">
              <div className="patient-ledger-col-header sticky top-0 z-10 items-center gap-3 bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
                <div className="w-32 shrink-0">{t('columns.date')}</div>
                <div className="min-w-[10rem] flex-1">{t('columns.treatment')}</div>
                <div className="w-24 shrink-0 text-right">{t('columns.debit')}</div>
                <div className="w-24 shrink-0 text-right">{t('columns.credit')}</div>
                <div className="w-24 shrink-0 text-right">{t('columns.balance')}</div>
              </div>

              {displayRows.length === 0 ? (
                <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">{t('empty', { currency: currency || getClinicCurrency() })}</div>
              ) : (
                <div className="space-y-2 py-1">
                  {displayRows.map((row) => {
                    const isBalanceRow = row.kind === 'balance';
                    const selected = !isBalanceRow && selectedRowId === row.id;

                    // A row being edited swaps its whole static display for the matching
                    // inline editor, pre-filled, in the same slot — same visual position,
                    // no dialog. QuoteInvoiceInlineEditor derives its own editKind from
                    // `row.status`, so it doesn't need to be told apart here.
                    if (editingItemRowId === row.id) {
                      return (
                        <div key={row.id} className="rounded-lg">
                          <QuoteInvoiceInlineEditor
                            doc={row.status === 'presupuestado' ? 'quote' : 'invoice'}
                            editRow={row}
                            editInvoice={row.invoiceId ? ledgerData?.invoices.find((i) => i.id === row.invoiceId) : undefined}
                            editQuote={row.status === 'presupuestado' ? ledgerData?.quotes.find((q) => q.id === row.quoteId) : undefined}
                            // The whole item set: needed both for this one item's prefill
                            // (notably tooth_number, which isn't on LedgerRow) and because
                            // saving a presupuesto line re-sends every sibling on the same
                            // QUOTES_UPSERT (the backend rebuilds quote_items from it).
                            editItems={row.status === 'presupuestado'
                              ? ledgerData?.quoteItemsByQuote[row.quoteId || '']
                              : ledgerData?.invoiceItemsByInvoice[row.invoiceId || '']}
                            userId={userId}
                            currency={row.currency}
                            onCancel={() => setEditingItemRowId(null)}
                            onSaved={async () => { setEditingItemRowId(null); await load(true); }}
                          />
                        </div>
                      );
                    }
                    if (editingPaymentRowId === row.id) {
                      return (
                        <div key={row.id} className="rounded-lg">
                          <PaymentInlineEditor
                            userId={userId}
                            patientName={patientName}
                            patientEmail={patientEmail}
                            currency={row.currency}
                            pendingInvoices={pendingInvoices}
                            editRow={row}
                            editPayment={findRowPayment(ledgerData?.payments, row)}
                            maxEditAmount={conversionEditCeiling(ledgerData?.payments, row)}
                            onCancel={() => setEditingPaymentRowId(null)}
                            onSaved={async () => { setEditingPaymentRowId(null); await load(true); }}
                          />
                        </div>
                      );
                    }
                    if (editingCreditNoteRow?.id === row.id) {
                      const creditNoteInvoice = row.invoiceId ? ledgerData?.invoices.find((i) => i.id === row.invoiceId) : undefined;
                      const parentInvoiceId = creditNoteInvoice?.parent_id;
                      const parentInvoiceForCreditNote = parentInvoiceId ? ledgerData?.invoices.find((i) => i.id === parentInvoiceId) : undefined;
                      // Falls back to the normal row below if the parent can't be resolved
                      // (shouldn't happen for a structured credit note, but avoids a dead end).
                      if (parentInvoiceId) {
                        return (
                          <div key={row.id} className="rounded-lg">
                            <CreditNoteInlineEditor
                              row={row}
                              userId={userId}
                              parentInvoiceId={parentInvoiceId}
                              sedeId={parentInvoiceForCreditNote?.sede_id}
                              maxCreditable={getMaxCreditableForInvoice(parentInvoiceId) + (creditNoteInvoice?.total || 0)}
                              onCancel={() => setEditingCreditNoteRow(null)}
                              onSaved={async () => { setEditingCreditNoteRow(null); await load(true); }}
                            />
                          </div>
                        );
                      }
                    }

                    // Only rows that can actually have a payment↔invoice link show the
                    // popover: direct payments, and billed treatments (not unbilled
                    // presupuestos or credit notes, which don't carry `invoice_payments`).
                    const showAllocationsLink = row.kind === 'payment'
                      ? !!row.paymentId
                      : row.kind === 'item' && !!row.invoiceId && ['facturado', 'parcial', 'pagado'].includes(row.status || '');
                    const isHighlighted = !selected && !!row.docNo && highlightedDocNos?.has(row.docNo);
                    return (
                      // Wrapper carries the selection ring so it wraps the row AND its
                      // attached action bar as one unit, un-clipped by the scroll edges.
                      <div
                        key={row.id}
                        className={cn(
                          'rounded-lg',
                          selected && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
                          isHighlighted && 'ring-2 ring-amber-400 ring-offset-2 ring-offset-background',
                        )}
                      >
                        <div
                          role={isBalanceRow ? undefined : 'button'}
                          tabIndex={isBalanceRow ? undefined : 0}
                          onClick={isBalanceRow ? undefined : () => { setCreateDoc(null); setEditingItemRowId(null); setEditingPaymentRowId(null); setEditingCreditNoteRow(null); setSelectedRowId(selected ? null : row.id); }}
                          onKeyDown={isBalanceRow ? undefined : (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCreateDoc(null); setEditingItemRowId(null); setEditingPaymentRowId(null); setEditingCreditNoteRow(null); setSelectedRowId(selected ? null : row.id); } }}
                          className={cn(
                            // Below `sm` this wraps onto two lines: date/title on the first,
                            // Debe/Haber/Saldo (as a full-width mini-grid, see below) on the
                            // second — no more forced horizontal scroll to see the balance.
                            'flex flex-wrap items-center gap-3 border px-3 py-2.5',
                            isBalanceRow ? 'cursor-default italic' : 'cursor-pointer',
                            cardAccentClass(row),
                            selected ? 'rounded-t-lg border-b-0' : 'rounded-lg',
                          )}
                        >
                          <div className="flex w-32 shrink-0 flex-col gap-1">
                            <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDisplayDate(row.date)}</span>
                            {renderStatusCell(row)}
                          </div>
                          <div className="flex min-w-[10rem] flex-1 items-center gap-2">
                            <RowKindIcon row={row} />
                            {row.status === 'presupuestado' && <PresupuestoBadge />}
                            <div className="flex min-w-0 flex-1 flex-col">
                              <span className="flex items-center gap-1.5 truncate text-sm font-medium">
                                <span className="truncate">{isBalanceRow ? t('openingBalance.label') : row.label}</span>
                                {!isBalanceRow && row.toothNumber != null && (
                                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                                    <ToothIcon className="h-2.5 w-2.5" />
                                    {row.toothNumber}
                                  </span>
                                )}
                              </span>
                              {isBalanceRow ? (
                                <span className="truncate text-xs text-muted-foreground">{t('openingBalance.hint')}</span>
                              ) : (
                                <>
                                  {docNumbersLabel(row, t) && (
                                    <span className="truncate text-xs text-muted-foreground">{docNumbersLabel(row, t)}</span>
                                  )}
                                  {row.dueDate && (
                                    <span className="truncate text-xs text-muted-foreground">{t('docLine.dueDate')}: {formatDisplayDate(row.dueDate)}</span>
                                  )}
                                  {row.conversion && (
                                    <span className="truncate text-xs text-muted-foreground">
                                      {t(row.conversion.side === 'source' ? 'conversion.rowSource' : 'conversion.rowTarget', {
                                        source: fmtAmountZero(row.conversion.sourceAmount, row.conversion.sourceCurrency),
                                        target: fmtAmountZero(row.conversion.targetAmount, row.conversion.targetCurrency),
                                        rate: fmtNumber2(row.conversion.rate),
                                        doc: row.conversion.invoiceDocNo || '—',
                                      })}
                                    </span>
                                  )}
                                  {row.notes && (
                                    <span className="truncate text-[11px] italic text-muted-foreground/80">{row.notes}</span>
                                  )}
                                </>
                              )}
                            </div>
                            {showAllocationsLink && (
                              <RowAllocationsPopover row={row} invoiceDocNoById={invoiceDocNoById} serviceLabelByDocNo={serviceLabelByDocNo} onHighlight={setHighlightedDocNos} />
                            )}
                          </div>
                          {/* Debe/Haber/Saldo: `patient-ledger-amounts` becomes `display:contents`
                              once the panel is wide enough, so these three cells rejoin the row
                              as plain fixed-width columns (matching the header above) with no
                              extra box of their own; below that width it's a real full-width flex
                              row that forces itself onto a new line, and each cell gets its own
                              label since the column header is hidden there. */}
                          <div className="patient-ledger-amounts w-full items-center gap-2 border-t border-border/60 pt-2">
                            <div className="patient-ledger-amount-cell text-sm tabular-nums">
                              <div className="patient-ledger-amount-label text-[9px] font-medium uppercase tracking-wide text-muted-foreground">{t('columns.debit')}</div>
                              {fmtAmountZero(row.debe, row.currency)}
                              {/* El importe ya viene rebajado: la nota deja ver por que. */}
                              <AppliedDiscountNote
                                line={{ discount_mode: row.discountMode, discount_value: row.discountValue, discount_amount: row.discountAmount }}
                                currency={row.currency}
                              />
                              {row.status === 'presupuestado' && (
                                <div className="text-[10px] font-normal not-italic text-muted-foreground">{t('footer.notCounted')}</div>
                              )}
                            </div>
                            <div className="patient-ledger-amount-cell text-sm tabular-nums">
                              <div className="patient-ledger-amount-label text-[9px] font-medium uppercase tracking-wide text-muted-foreground">{t('columns.credit')}</div>
                              {fmtAmountZero(row.haber, row.currency)}
                            </div>
                            <div className="patient-ledger-amount-cell text-sm font-semibold tabular-nums">
                              <div className="patient-ledger-amount-label text-[9px] font-medium uppercase tracking-wide text-muted-foreground">{t('columns.balance')}</div>
                              {fmtAmountZero(row.runningBalance, row.currency)}
                            </div>
                          </div>
                        </div>
                        {selected && (
                          <div
                            className="flex flex-wrap items-center justify-center gap-2 rounded-b-lg border border-t-0 border-border bg-muted/40 px-3 py-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {renderSelectionActions(row)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Inline create editor — shown just above the footer when a "+" in the footer
              is clicked; otherwise nothing renders here. Takes its natural height when
              there's room; on a short panel it shrinks (down to a floor) and scrolls, with
              its save/cancel header sticky, instead of pushing the list and footer out. */}
          {createDoc !== null && (
            <div className="min-h-[8rem] overflow-y-auto">
              {createDoc === 'payment' ? (
                <PaymentInlineEditor
                  userId={userId}
                  patientName={patientName}
                  patientEmail={patientEmail}
                  currency={editorCurrency}
                  createdToastExtra={createdToastExtra}
                  pendingInvoices={pendingInvoices}
                  onCancel={() => setCreateDoc(null)}
                  onSaved={handleInlineSaved}
                />
              ) : (
                <QuoteInvoiceInlineEditor
                  doc={createDoc}
                  userId={userId}
                  currency={editorCurrency}
                  createdToastExtra={createdToastExtra}
                  onCancel={() => setCreateDoc(null)}
                  onSaved={handleInlineSaved}
                />
              )}
            </div>
          )}

          {/* Footer: create buttons; Total Debe / Total Haber / Saldo Final. Below the same
              panel-width threshold as the rows, the totals drop to their own full-width
              3-column row under the buttons (still no horizontal scroll needed); above it
              they sit inline on the right, each aligned under its ledger column (pr-5
              matches the rows' right inset: wrapper px-2 + card px-3). */}
          <div className="patient-ledger-footer flex shrink-0 gap-3 border-t pl-1 pr-5 pt-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              {canCreateQuote && (
                <Button data-help-id={composeHelpId(helpScope, 'btn', 'ledger-add-quote')} size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setSelectedRowId(null); setEditingItemRowId(null); setEditingPaymentRowId(null); setEditingCreditNoteRow(null); setCreateDoc('quote'); }}>
                  <Plus className="h-3.5 w-3.5" /><FileText className="h-3.5 w-3.5" />{t('inline.addQuote')}
                </Button>
              )}
              {canCreateTreatment && (
                <Button data-help-id={composeHelpId(helpScope, 'btn', 'ledger-add-treatment')} size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setSelectedRowId(null); setEditingItemRowId(null); setEditingPaymentRowId(null); setEditingCreditNoteRow(null); setCreateDoc('invoice'); }}>
                  <Plus className="h-3.5 w-3.5" /><Receipt className="h-3.5 w-3.5" />{t('inline.addTreatment')}
                </Button>
              )}
              {canCreatePaymentPerm && (
                <Button data-help-id={composeHelpId(helpScope, 'btn', 'ledger-add-payment')} size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setSelectedRowId(null); setEditingItemRowId(null); setEditingPaymentRowId(null); setEditingCreditNoteRow(null); setCreateDoc('payment'); }}>
                  <Plus className="h-3.5 w-3.5" /><Banknote className="h-3.5 w-3.5" />{t('inline.addPayment')}
                </Button>
              )}
            </div>
            <div className="patient-ledger-footer-totals grid grid-cols-3 gap-2">
              <div className="patient-ledger-footer-total-cell text-right">
                <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{t('footer.totalDebit')}</div>
                <div className="text-sm font-semibold tabular-nums">{fmtAmountZero(totals.totalDebe, currency || getClinicCurrency())}</div>
              </div>
              <div className="patient-ledger-footer-total-cell text-right">
                <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{t('footer.totalCredit')}</div>
                <div className="text-sm font-semibold tabular-nums">{fmtAmountZero(totals.totalHaber, currency || getClinicCurrency())}</div>
              </div>
              <div className="patient-ledger-footer-total-cell text-right">
                <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{t('footer.finalBalance')}</div>
                <div
                  className={cn(
                    'text-sm font-semibold tabular-nums',
                    totals.finalBalance > 0.005
                      ? 'text-red-600 dark:text-red-400'
                      : totals.finalBalance < -0.005
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-foreground',
                  )}
                >
                  {fmtAmountZero(totals.finalBalance, currency || getClinicCurrency())}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <QuoteBillingDialog
        open={!!billingQuote}
        onOpenChange={(open) => { if (!open) { setBillingQuote(null); setBillingItemId(null); } }}
        quote={billingQuote}
        quoteItems={[]}
        onlyQuoteItemId={billingItemId ?? undefined}
        isSales
        onSuccess={async () => { setBillingQuote(null); setBillingItemId(null); await load(true); }}
      />

      <SendDocumentEmailDialog document={emailTarget} onClose={() => setEmailTarget(null)} />

      <Dialog
        open={!!creditNoteRow}
        onOpenChange={(open) => { if (!open) setCreditNoteRow(null); }}
      >
        <DialogContent className="sm:max-w-[480px]" confirmOnClose isDirty={creditNoteForm.formState.isDirty}>
          <Form {...creditNoteForm}>
            <form onSubmit={creditNoteForm.handleSubmit(handleSubmitCreditNote)}>
              <DialogHeader>
                <DialogTitle>{t('dialogs.creditNote.title')}</DialogTitle>
                <DialogDescription>{t('dialogs.creditNote.description', { service: creditNoteRow?.label || '' })}</DialogDescription>
              </DialogHeader>
              <DialogBody className="space-y-4 py-4 px-6">
                {creditNoteRow?.invoiceId && (
                  <p className="text-xs text-muted-foreground">
                    {t('dialogs.creditNote.maxCreditable', { max: getMaxCreditableForInvoice(creditNoteRow.invoiceId).toFixed(2) })}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={creditNoteForm.control} name="quantity" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('dialogs.creditNote.quantity')}</FormLabel>
                      <FormControl><Input type="number" min={1} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={creditNoteForm.control} name="unit_price" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('dialogs.creditNote.unitPrice')}</FormLabel>
                      <FormControl><Input type="number" min={0} step="0.01" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={creditNoteForm.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('dialogs.creditNote.notes')}</FormLabel>
                    <FormControl><Textarea {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </DialogBody>
              <DialogFooter>
                <DialogCancelButton disabled={isSubmittingCreditNote}>{t('dialogs.creditNote.cancel')}</DialogCancelButton>
                <Button type="submit" disabled={isSubmittingCreditNote}>
                  {isSubmittingCreditNote && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t('dialogs.creditNote.save')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmAction} onOpenChange={(open) => { if (!open) setConfirmAction(null); }}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.type === 'quote' && t('dialogs.deleteQuote.title')}
              {confirmAction?.type === 'payment' && t('dialogs.deletePayment.title')}
              {confirmAction?.type === 'creditNote' && t('dialogs.deleteCreditNote.title')}
              {confirmAction?.type === 'revertInvoice' && t('dialogs.revertInvoice.title')}
              {confirmAction?.type === 'deleteInvoice' && t('dialogs.deleteInvoice.title')}
              {confirmAction?.type === 'deleteInvoiceAndQuote' && t('dialogs.deleteInvoiceAndQuote.title')}
            </DialogTitle>
          </DialogHeader>
          <DialogBody className="px-6 py-4">
            <p className="text-sm text-muted-foreground">
              {confirmAction?.type === 'quote' && t('dialogs.deleteQuote.description')}
              {confirmAction?.type === 'payment' && t('dialogs.deletePayment.description')}
              {confirmAction?.type === 'creditNote' && t('dialogs.deleteCreditNote.description')}
              {confirmAction?.type === 'revertInvoice' && t('dialogs.revertInvoice.description')}
              {confirmAction?.type === 'deleteInvoice' && t('dialogs.deleteInvoice.description')}
              {confirmAction?.type === 'deleteInvoiceAndQuote' && t('dialogs.deleteInvoiceAndQuote.description')}
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)} disabled={isConfirmActionBusy}>
              {t('dialogs.deleteQuote.cancel')}
            </Button>
            <Button variant="destructive" onClick={handleConfirmAction} disabled={isConfirmActionBusy}>
              {isConfirmActionBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {confirmAction?.type === 'revertInvoice' ? t('dialogs.revertInvoice.confirm') : t('dialogs.deleteQuote.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </>
  );
});
PatientLedger.displayName = 'PatientLedger';
