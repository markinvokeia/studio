'use client';

import * as React from 'react';
import {
    AlertTriangle,
    Check,
    CheckCheck,
    Clock,
    MessageCircle,
    RefreshCw,
    UserRound,
    XCircle,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { WhatsAppConversationMessage } from '@/lib/types';
import { cn, formatUtcDateTime } from '@/lib/utils';

export interface WhatsAppMessagesListProps {
    messages: WhatsAppConversationMessage[];
    isLoading?: boolean;
    isRefreshing?: boolean;
    error?: string | null;
    onRetry?: () => void;
    emptyTitle?: string;
    emptyDescription?: string;
    compact?: boolean;
}

type BadgeVariant = React.ComponentProps<typeof Badge>['variant'];

function formatStatus(message: WhatsAppConversationMessage, t: ReturnType<typeof useTranslations<'WhatsAppMessages'>>): {
    label: string;
    variant: BadgeVariant;
    Icon: React.ElementType;
} {
    const status = String(message.status || '').toLowerCase();
    if (message.direction === 'outbound' && message.next_retry_at) {
        return { label: t('status.retrying'), variant: 'warning', Icon: Clock };
    }
    switch (status) {
        case 'received':
            return { label: t('status.received'), variant: 'secondary', Icon: MessageCircle };
        case 'queued':
            return { label: t('status.queued'), variant: 'outline', Icon: Clock };
        case 'sent':
            return { label: t('status.sent'), variant: 'info', Icon: Check };
        case 'delivered':
            return { label: t('status.delivered'), variant: 'success', Icon: CheckCheck };
        case 'read':
            return { label: t('status.read'), variant: 'success', Icon: CheckCheck };
        case 'failed':
            return { label: t('status.failed'), variant: 'destructive', Icon: XCircle };
        case 'not_sent':
            return { label: t('status.not_sent'), variant: 'destructive', Icon: XCircle };
        default:
            return { label: t('status.unknown'), variant: 'outline', Icon: Clock };
    }
}

function messageBody(message: WhatsAppConversationMessage, t: ReturnType<typeof useTranslations<'WhatsAppMessages'>>) {
    const text = String(message.message_text || '').trim();
    const templateName = String(message.template_name || '').trim();
    const type = String(message.message_type || '').toLowerCase();

    if (templateName) {
        return {
            templateLabel: t('templateLabel', { name: templateName }),
            text: text && text !== templateName ? text : null,
        };
    }
    if (text) return { templateLabel: null, text };
    if (type && type !== 'text') {
        const key = ['image', 'document', 'audio', 'video', 'sticker'].includes(type) ? `media.${type}` : 'media.other';
        return { templateLabel: null, text: t(key as any) };
    }
    return { templateLabel: null, text: null };
}

function MessageRow({ message }: { message: WhatsAppConversationMessage }) {
    const t = useTranslations('WhatsAppMessages');
    const isInbound = message.direction === 'inbound' || message.sender === 'patient';
    const senderKey = isInbound ? 'sender.patient' : message.sender === 'human' ? 'sender.staff' : 'sender.assistant';
    const status = formatStatus(message, t);
    const { Icon: StatusIcon } = status;
    const body = messageBody(message, t);
    const errorTitle = String(message.error_title || '').trim();
    const errorMessage = String(message.error_message || '').trim();
    const errorCode = String(message.error_code || '').trim();
    const hasError = String(message.status || '').toLowerCase() === 'failed'
        || String(message.status || '').toLowerCase() === 'not_sent'
        || !!errorTitle || !!errorMessage || !!errorCode;
    const retryCount = Number(message.retry_count || 0);
    const showRetryCount = retryCount > 0 && (hasError || !!message.next_retry_at);
    const SenderIcon = isInbound ? UserRound : MessageCircle;

    return (
        <article className={cn('rounded-xl border border-border bg-card p-3 shadow-sm', isInbound ? 'border-l-2 border-l-muted-foreground/30' : 'border-l-2 border-l-primary/50')}>
            <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                    <span className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                        isInbound ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary',
                    )}>
                        <SenderIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground">{t(senderKey as any)}</p>
                        <p className="text-[11px] text-muted-foreground">
                            <time dateTime={message.created_at}>{formatUtcDateTime(message.created_at)}</time>
                        </p>
                    </div>
                </div>
                <Badge variant={status.variant} className="shrink-0 gap-1">
                    <StatusIcon className="h-3 w-3" aria-hidden="true" />
                    {status.label}
                </Badge>
            </div>

            {body.templateLabel && (
                <p className={cn('mt-2 text-xs font-medium text-muted-foreground', !body.text && 'mb-0')}>{body.templateLabel}</p>
            )}
            {body.text && (
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{body.text}</p>
            )}

            {hasError && (
                <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 space-y-0.5">
                        <p className="font-medium">{errorTitle || t('errorTitle')}</p>
                        {(errorMessage || errorCode) && (
                            <p className="break-words">{errorMessage || errorCode}</p>
                        )}
                        {!errorTitle && !errorMessage && !errorCode && <p>{t('errorFallback')}</p>}
                    </div>
                </div>
            )}

            {showRetryCount && (
                <p className="mt-1.5 text-[11px] text-muted-foreground">{t('retryInfo', { count: retryCount })}</p>
            )}
            {message.next_retry_at && (
                <p className="text-[11px] text-muted-foreground">
                    {t('retryScheduled', { date: formatUtcDateTime(message.next_retry_at) })}
                </p>
            )}
        </article>
    );
}

export function WhatsAppMessagesList({
    messages,
    isLoading = false,
    isRefreshing = false,
    error = null,
    onRetry,
    emptyTitle,
    emptyDescription,
    compact = false,
}: WhatsAppMessagesListProps) {
    const t = useTranslations('WhatsAppMessages');

    if (isLoading && messages.length === 0) {
        return (
            <div className="space-y-2" aria-busy="true" aria-label={t('loading')}>
                {[0, 1, 2].map((i) => (
                    <div key={i} className="rounded-xl border border-border bg-card p-3">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <Skeleton className="h-7 w-7 rounded-full" />
                                <div className="space-y-1">
                                    <Skeleton className="h-3 w-24" />
                                    <Skeleton className="h-2.5 w-28" />
                                </div>
                            </div>
                            <Skeleton className="h-5 w-20 rounded-full" />
                        </div>
                        <Skeleton className="mt-3 h-4 w-4/5" />
                    </div>
                ))}
            </div>
        );
    }

    if (error && messages.length === 0) {
        return (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
                <div className="flex items-start gap-2 text-destructive">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 space-y-1">
                        <p className="font-medium">{t('loadError')}</p>
                        <p className="break-words text-xs text-muted-foreground">{error}</p>
                    </div>
                </div>
                {onRetry && (
                    <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry} disabled={isRefreshing}>
                        <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', isRefreshing && 'animate-spin')} aria-hidden="true" />
                        {t('retry')}
                    </Button>
                )}
            </div>
        );
    }

    if (messages.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-6 text-center">
                <MessageCircle className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium">{emptyTitle || t('emptyTitle')}</p>
                <p className="mt-1 text-xs text-muted-foreground">{emptyDescription || t('emptyDescription')}</p>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {error && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    <span className="min-w-0 break-words">{error}</span>
                    {onRetry && (
                        <Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 gap-1 px-2 text-xs" onClick={onRetry} disabled={isRefreshing}>
                            <RefreshCw className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')} aria-hidden="true" />
                            {t('retry')}
                        </Button>
                    )}
                </div>
            )}
            <div className={cn('space-y-2', compact && 'space-y-1.5')}>
                {messages.map((message) => <MessageRow key={message.id} message={message} />)}
            </div>
        </div>
    );
}

export default WhatsAppMessagesList;
