'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { DatePickerInput } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LabMoreFilters } from '@/components/lab-requests/lab-table-toolbar';

/** Radix no admite '' como valor de una opción. */
const ANY = '__any__';

export interface StudyOrderMoreFiltersProps {
    sedes: Array<{ id: string | number; name: string }>;
    /** '' = cualquiera. */
    sedeId: string;
    onSedeChange: (value: string) => void;
    /** yyyy-MM-dd; '' = sin límite. */
    dateFrom: string;
    onDateFromChange: (value: string) => void;
    dateTo: string;
    onDateToChange: (value: string) => void;
    onClear: () => void;
}

/** Sede preferida y fecha de confirmación: los filtros menos usados de la bandeja, en una ventana. */
export function StudyOrderMoreFilters({
    sedes, sedeId, onSedeChange, dateFrom, onDateFromChange, dateTo, onDateToChange, onClear,
}: StudyOrderMoreFiltersProps) {
    const t = useTranslations('StudyOrdersPage.moreFilters');
    const count = [sedeId, dateFrom, dateTo].filter(Boolean).length;
    return (
        <LabMoreFilters
            data-help-id="study-orders.btn.filters"
            label={t('label')}
            clearLabel={t('clear')}
            count={count}
            onClear={onClear}
        >
            <div className="grid gap-3 sm:grid-cols-2">
                {/* Con una sola sede no hay nada que elegir. */}
                {(sedes.length > 1 || !!sedeId) && (
                    <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="so-filter-sede" className="text-xs text-muted-foreground">{t('sede')}</Label>
                        <Select value={sedeId || ANY} onValueChange={(next) => { if (next) onSedeChange(next === ANY ? '' : next); }}>
                            <SelectTrigger id="so-filter-sede" className="h-9" data-help-id="study-orders.filter.sede"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ANY}>{t('anySede')}</SelectItem>
                                {sedes.map((sede) => <SelectItem key={sede.id} value={String(sede.id)}>{sede.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                )}
                <div className="space-y-1" data-help-id="study-orders.filter.date-from">
                    <Label className="text-xs text-muted-foreground">{t('from')}</Label>
                    <DatePickerInput value={dateFrom} onChange={onDateFromChange} />
                </div>
                <div className="space-y-1" data-help-id="study-orders.filter.date-to">
                    <Label className="text-xs text-muted-foreground">{t('to')}</Label>
                    <DatePickerInput value={dateTo} onChange={onDateToChange} />
                </div>
                {/* Un borrador todavía no tiene fecha de confirmación: con fecha puesta no sale. */}
                <p className="text-xs text-muted-foreground sm:col-span-2">{t('dateHint')}</p>
            </div>
        </LabMoreFilters>
    );
}
