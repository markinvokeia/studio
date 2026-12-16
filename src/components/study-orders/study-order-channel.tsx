'use client';

import * as React from 'react';
import { CircleHelp, Globe, Inbox, Mail, MessageCircle, Phone, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useDataTableToolbarCompact } from '@/components/ui/data-table-toolbar-context';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { cn } from '@/lib/utils';
import { STUDY_ORDER_CHANNEL_FILTERS } from '@/constants/study-order-status';
import type { StudyOrderChannelFilter } from '@/lib/types';

export type ChannelFilterValue = 'all' | StudyOrderChannelFilter;

const CHANNEL_ICONS: Record<ChannelFilterValue, React.ComponentType<{ className?: string }>> = {
    all: Inbox,
    phone: Phone,
    in_person: UserRound,
    whatsapp: MessageCircle,
    email: Mail,
    portal: Globe,
    none: CircleHelp,
};

export interface StudyOrderChannelFilterProps {
    value: ChannelFilterValue;
    onChange: (value: ChannelFilterValue) => void;
}

/**
 * Filtro por canal de origen de la bandeja. En una barra angosta (celular o con el detalle abierto)
 * queda solo el ícono; el nombre sigue en el desplegable.
 */
export function StudyOrderChannelFilterSelect({ value, onChange }: StudyOrderChannelFilterProps) {
    const t = useTranslations('StudyOrdersPage.channel');
    const compact = useDataTableToolbarCompact();
    const Icon = CHANNEL_ICONS[value];
    return (
        <Select value={value} onValueChange={(next) => onChange(next as ChannelFilterValue)}>
            <SelectTrigger
                className={cn('h-9', compact ? 'relative w-9 justify-center px-0 [&>svg:last-child]:hidden' : 'w-[180px]')}
                aria-label={t('label')}
                title={compact ? t('label') : undefined}
                data-help-id="study-orders.filter.channel"
            >
                {compact ? (
                    <>
                        <Icon className="h-4 w-4" />
                        <span className="sr-only"><SelectValue /></span>
                        {value !== 'all' && (
                            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                        )}
                    </>
                ) : <SelectValue />}
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="all">{t('all')}</SelectItem>
                {STUDY_ORDER_CHANNEL_FILTERS.map((channel) => (
                    <SelectItem key={channel} value={channel}>{t(channel)}</SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
