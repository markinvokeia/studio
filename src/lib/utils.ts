import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, parseISO } from "date-fns"
import type { QuoteItem, TreatmentDetail } from '@/lib/types'
import { formatMoney, formatMoneyCompact, formatMultiCurrency } from '@/lib/currency'
import { getDateFnsLocale } from '@/lib/locale'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return 'N/A';

  try {
    const dateString = typeof date === 'string' ? date.replace('Z', '') : String(date);
    const d = typeof date === 'string' ? parseISO(dateString) : date;
    if (isNaN(d.getTime())) return 'Invalid Date';
    return format(d, 'dd/MM/yyyy HH:mm');
  } catch (error) {
    console.error('Error formatting date:', error);
    return 'Invalid Date';
  }
}

/**
 * Parses a genuinely UTC timestamp (see `formatUtcDateTime`) into a `Date` in the
 * viewer's local time, for callers that need their own layout (time only, day
 * grouping). Returns null when the value is empty or invalid.
 */
export function parseUtcInstant(date: string | Date | null | undefined): Date | null {
  if (!date) return null;
  const d = typeof date === 'string' ? parseISO(date.endsWith('Z') ? date : `${date}Z`) : date;
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Formats a genuinely UTC timestamp (e.g. `audit_log.changed_at`, or any other
 * `timestamp without time zone` column whose value is written by a Postgres
 * `now()`/`CURRENT_TIMESTAMP` default rather than by the application) into the
 * viewer's local time.
 *
 * Unlike `formatDateTime`, this does NOT strip the `Z` suffix: those DB-generated
 * columns hold a real UTC instant (the DB session timezone is `Etc/UTC`), so the
 * conversion to local time must actually happen. Using `formatDateTime` on them
 * displays the raw UTC clock value as if it were already local, showing times
 * ahead by the local UTC offset (e.g. 3 hours in GMT-3).
 */
export function formatUtcDateTime(date: string | Date | null | undefined): string {
  if (!date) return 'N/A';

  try {
    const d = typeof date === 'string' ? parseISO(date.endsWith('Z') ? date : `${date}Z`) : date;
    if (isNaN(d.getTime())) return 'Invalid Date';
    return format(d, 'dd/MM/yyyy HH:mm');
  } catch (error) {
    console.error('Error formatting UTC date:', error);
    return 'Invalid Date';
  }
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return 'N/A';

  try {
    // Handle string dates without timezone conversion to prevent day shifting
    if (typeof date === 'string') {
      // If it's an ISO string with time component, extract just the date part
      if (date.includes('T')) {
        return date.split('T')[0];
      }
      // If it's already a date string, return as-is
      return date;
    }
    
    // Handle Date objects
    if (isNaN(date.getTime())) return 'Invalid Date';
    return format(date, 'yyyy-MM-dd');
  } catch (error) {
    console.error('Error formatting date:', error);
    return 'Invalid Date';
  }
}

// Specialized function for holiday dates to ensure consistent handling
export function formatHolidayDate(date: string | Date | null | undefined): string {
  if (!date) return 'N/A';

  try {
    const dateStr = typeof date === 'string' ? date : format(date, 'yyyy-MM-dd');
    const isoDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
    const [year, month, day] = isoDate.split('-');
    return `${day}/${month}/${year}`;
  } catch (error) {
    console.error('Error formatting holiday date:', error);
    return 'Invalid Date';
  }
}

/**
 * Converts a Date to a local ISO string without timezone conversion.
 * Returns format: "2026-04-02T14:00:00" (no 'Z' suffix)
 * Use this instead of toISOString() when sending dates to the backend
 * to avoid UTC conversion that causes 3-hour shifts in GMT-3.
 */
export function toLocalISOString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

/**
 * A `DatePickerInput` only lets the user pick a day — once touched, its value collapses
 * to midnight (via `parseISO('yyyy-MM-dd')`), losing whatever real time-of-day the field
 * held before. For same-day records that matters: a ledger/timeline sorted by this
 * timestamp would misorder a midnight-truncated entry before one created earlier the same
 * day with a real time. When the picked day is today, swap in the current wall-clock time
 * instead of midnight; a genuinely backdated (different-day) pick is left untouched.
 */
export function preserveTimeIfToday(picked: Date): Date {
  const now = new Date();
  return picked.toDateString() === now.toDateString() ? now : picked;
}

type DocumentWithDocNo = {
  doc_no?: string;
  invoice_doc_no?: string;
  quote_doc_no?: string;
  payment_doc_no?: string;
  id: string;
};

type DocumentType = 'invoice' | 'quote' | 'payment';

export function getDocumentFileName(doc: DocumentWithDocNo, type: DocumentType): string {
  if (doc.doc_no) return doc.doc_no;
  if (type === 'invoice' && doc.invoice_doc_no) return doc.invoice_doc_no;
  if (type === 'quote' && doc.quote_doc_no) return doc.quote_doc_no;
  if (type === 'payment' && doc.payment_doc_no) return doc.payment_doc_no;
  return doc.id;
}

/**
 * Formats a date string or Date object as 'dd/MM/yyyy' without timezone conversion.
 * Handles ISO strings with time components (e.g. '2026-04-19T00:00:00.000Z') correctly
 * by extracting the date part before any Date object conversion.
 */
export function formatDisplayDate(date: string | Date | null | undefined): string {
  const datePart = formatDate(date);
  if (!datePart || datePart === 'N/A' || datePart === 'Invalid Date') return datePart || 'N/A';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return datePart;
  const [year, month, day] = datePart.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Same as `formatDisplayDate` but prefixed with the capitalized weekday name (e.g.
 * "Jueves, 20/08/2026"). The weekday is derived from the y/m/d components as a local
 * `Date` (never `parseISO` on the raw string) so it can't shift a day off from timezone
 * conversion. `locale` picks the weekday's language — pass the active next-intl locale.
 */
export function formatDisplayDateWithWeekday(date: string | Date | null | undefined, locale: string = 'es'): string {
  const displayDate = formatDisplayDate(date);
  if (!displayDate || displayDate === 'N/A' || displayDate === 'Invalid Date') return displayDate;
  const datePart = formatDate(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return displayDate;
  const [year, month, day] = datePart.split('-').map(Number);
  const weekday = format(new Date(year, month - 1, day), 'EEEE', { locale: getDateFnsLocale(locale) });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${displayDate}`;
}

/**
 * Validates that a value is a non-empty string (excluding 'null' string)
 */
export function isValidString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && value !== 'null';
}

function compareNumericStrings(left: string, right: string): number {
  const leftNumber = Number(left);
  const rightNumber = Number(right);
  const leftIsNumeric = Number.isFinite(leftNumber);
  const rightIsNumeric = Number.isFinite(rightNumber);

  if (leftIsNumeric && rightIsNumeric && leftNumber !== rightNumber) {
    return leftNumber - rightNumber;
  }

  return left.localeCompare(right, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function sortQuoteItems<T extends Pick<QuoteItem, 'id'>>(items: T[]): T[] {
  return [...items].sort((left, right) => compareNumericStrings(String(left.id || ''), String(right.id || '')));
}

export function formatServicePrice(
  price: number | string | null | undefined,
  currency: string | null | undefined,
  freeLabel: string,
): string {
  const normalizedPrice = Number(price ?? 0);

  if (!Number.isFinite(normalizedPrice) || normalizedPrice === 0) {
    return freeLabel;
  }

  return formatMoney(normalizedPrice, currency);
}

/**
 * Importe con su código de moneda, como `1.234 (USD)`.
 *
 * @deprecated Usar `formatMoney`/`formatMoneyCompact` de `@/lib/currency`, que
 * formatean con el símbolo y el locale de la moneda en vez de anteponer
 * siempre los separadores uruguayos. Se mantiene porque lo usan ~20 archivos.
 */
export function fmtMoney(amount: number, currency: string): string {
  return formatMoneyCompact(amount, currency, { showSymbol: false, showCode: true });
}

/**
 * @deprecated Usar `formatMultiCurrency` de `@/lib/currency`.
 */
export function fmtMultiCurrency(amounts: Record<string, number>): string {
  return formatMultiCurrency(amounts);
}

/**
 * Normaliza un tratamiento crudo del backend al shape de TreatmentDetail
 * que usa el frontend. El backend guarda el ID del servicio como
 * `service_catalog_id` (número), mientras que el frontend trabaja con
 * `service_id` (string). También usa `descripcion` como fallback para
 * `service_name` cuando el backend no lo incluye.
 */
export function normalizeTratamiento(raw: any): TreatmentDetail {
  const catalogId = raw.service_catalog_id ?? raw.service_id;
  return {
    numero_diente: raw.numero_diente ?? null,
    descripcion: raw.descripcion || '',
    is_for_next_session: raw.is_for_next_session ?? false,
    service_catalog_id: catalogId !== undefined && catalogId !== null ? catalogId : undefined,
    service_id: catalogId !== undefined && catalogId !== null ? String(catalogId) : undefined,
    service_name: raw.service_name || raw.descripcion || undefined,
    unit_price: raw.unit_price ?? undefined,
    quantity: raw.quantity ?? undefined,
  };
}

export function sanitizeTextForSpeech(value: string): string {
  return value
    .replace(/\\n/g, '. ')
    .replace(/\r?\n/g, '. ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/[_`#>~]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\.\s*\./g, '.')
    .trim();
}
