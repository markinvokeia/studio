'use client';

import * as React from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { WhatsAppMessagesList } from '@/components/whatsapp/whatsapp-messages-list';
import { useDataLoader } from '@/hooks/use-data-loader';
import { fetchWhatsAppMessages } from '@/services/whatsapp-messages';
import { cn } from '@/lib/utils';

export function OrderWhatsAppMessages({ orderId }: { orderId: string }) {
    const t = useTranslations('WhatsAppMessages');
    const {
        data: messages,
        isLoading,
        isRefreshing,
        error,
        reload,
    } = useDataLoader(
        (signal) => fetchWhatsAppMessages({ studyOrderId: orderId, signal }),
        [],
        [orderId],
        { enabled: Boolean(orderId) },
    );

    return (
        <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium">{t('orderTitle')}</h3>
                <span className="text-[11px] text-muted-foreground">{t('count', { count: messages.length })}</span>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 px-2 text-xs"
                    onClick={() => { void reload(); }}
                    disabled={isLoading || isRefreshing}
                    aria-label={t('refresh')}
                >
                    <RefreshCw className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')} aria-hidden="true" />
                    {t('refresh')}
                </Button>
            </div>
            <WhatsAppMessagesList
                messages={messages}
                isLoading={isLoading}
                isRefreshing={isRefreshing}
                error={error}
                onRetry={() => { void reload(); }}
                emptyTitle={t('orderEmptyTitle')}
                emptyDescription={t('orderEmptyDescription')}
                compact
            />
        </section>
    );
}

export default OrderWhatsAppMessages;
