'use client';

import * as React from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { WhatsAppMessagesList } from '@/components/whatsapp/whatsapp-messages-list';
import { useDataLoader } from '@/hooks/use-data-loader';
import { fetchWhatsAppMessages } from '@/services/whatsapp-messages';
import { cn } from '@/lib/utils';

export function PatientWhatsAppMessagesTab({ patientId }: { patientId: string }) {
    const t = useTranslations('WhatsAppMessages');
    const {
        data: messages,
        isLoading,
        isRefreshing,
        error,
        reload,
    } = useDataLoader(
        (signal) => fetchWhatsAppMessages({ patientId, signal }),
        [],
        [patientId],
        { enabled: Boolean(patientId) },
    );

    return (
        <div className="space-y-3" data-help-id="patients.section.whatsapp-messages">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h3 className="text-sm font-semibold">{t('title')}</h3>
                    <p className="text-xs text-muted-foreground">{t('description')}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">{t('count', { count: messages.length })}</span>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5"
                        onClick={() => { void reload(); }}
                        disabled={isLoading || isRefreshing}
                        aria-label={t('refresh')}
                    >
                        <RefreshCw className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')} aria-hidden="true" />
                        {t('refresh')}
                    </Button>
                </div>
            </div>
            <WhatsAppMessagesList
                messages={messages}
                isLoading={isLoading}
                isRefreshing={isRefreshing}
                error={error}
                onRetry={() => { void reload(); }}
            />
        </div>
    );
}

export default PatientWhatsAppMessagesTab;
