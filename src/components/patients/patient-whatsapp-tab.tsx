'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Bot, Mic, PauseCircle, RefreshCw, User as UserIcon, Users, MessageCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useDataLoader } from '@/hooks/use-data-loader';
import { formatPhoneNumber } from '@/lib/phone-text';
import { cn, formatDisplayDateWithWeekday, formatUtcDateTime, parseUtcInstant } from '@/lib/utils';
import { api } from '@/services/api';

import { API_ROUTES } from '@/constants/routes';
import type {
  PatientWhatsappConversationPage,
  WhatsappConversationMessage,
  WhatsappMessageSender,
} from '@/lib/types';

/** Mensajes por página: los más recientes al abrir y de a tantos al pedir anteriores. */
const PAGE_SIZE = 50;

const EMPTY_PAGE: PatientWhatsappConversationPage = {
  phone: null,
  shared_with_count: 0,
  status: null,
  messages: [],
  has_more: false,
};

function mapMessage(raw: any): WhatsappConversationMessage | null {
  const sender = raw?.sender;
  if (sender !== 'patient' && sender !== 'bot' && sender !== 'human') return null;
  return {
    id: Number(raw.id),
    sender,
    text: String(raw.text ?? ''),
    media_kind: raw.media_kind ?? null,
    created_at: String(raw.created_at ?? ''),
  };
}

/** Una página de la conversación de WhatsApp del paciente (su propio celular). Lanza el error para que la vista lo distinga de "sin mensajes". */
export async function fetchPatientWhatsappConversation(
  patientId: string,
  beforeId: number | null,
  signal?: AbortSignal,
): Promise<PatientWhatsappConversationPage> {
  const query: Record<string, string> = { patient_id: patientId, limit: String(PAGE_SIZE) };
  if (beforeId != null) query.before_id = String(beforeId);
  const responseData = await api.get(API_ROUTES.PATIENTS_WHATSAPP_CONVERSATION, query, undefined, { signal });
  const envelope = Array.isArray(responseData) ? responseData[0] : responseData;
  const data = envelope?.json?.data ?? envelope?.data ?? envelope ?? {};
  const rawMessages: unknown[] = Array.isArray(data.messages) ? data.messages : [];
  return {
    phone: data.phone ?? null,
    shared_with_count: Number(data.shared_with_count) || 0,
    status: data.status
      ? {
          agent_paused: data.status.agent_paused === true,
          paused_reason: data.status.paused_reason ?? null,
          paused_at: data.status.paused_at ?? null,
          last_message_at: data.status.last_message_at ?? null,
        }
      : null,
    messages: rawMessages.map(mapMessage).filter((m): m is WhatsappConversationMessage => !!m && !!m.id),
    has_more: data.has_more === true,
  };
}

/** El workflow guarda los audios transcritos con un prefijo ("[Audio] …"); con el ícono sobra. */
function stripAudioPrefix(text: string): string {
  return text.replace(/^\[Audio(?: del equipo)?\]\s*/i, '');
}

interface PatientWhatsappTabProps {
  patientId: string;
  /** Dependiente: sin celular propio se explica que la conversación está en la ficha del responsable. */
  isDependent?: boolean;
}

/**
 * Subpestaña "WhatsApp" de la ficha (Información): la conversación del celular del propio
 * paciente con el agente IA y el equipo, de solo lectura. Un dependiente sin celular no
 * muestra la del responsable: esa se ve en la ficha del responsable.
 */
export function PatientWhatsappTab({ patientId, isDependent = false }: PatientWhatsappTabProps) {
  const t = useTranslations('UsersPage.whatsapp');
  const locale = useLocale();

  const {
    data: latest,
    isLoading,
    isRefreshing,
    error: loadError,
    reload,
  } = useDataLoader(
    (signal) => fetchPatientWhatsappConversation(patientId, null, signal),
    EMPTY_PAGE,
    [patientId],
  );

  // Páginas más viejas pedidas con "Ver mensajes anteriores". Se descartan al recargar.
  const [older, setOlder] = React.useState<{ messages: WhatsappConversationMessage[]; hasMore: boolean } | null>(null);
  React.useEffect(() => { setOlder(null); }, [latest]);

  const messages = React.useMemo(
    () => [...(older?.messages ?? []), ...latest.messages],
    [older, latest.messages],
  );
  const hasMore = older ? older.hasMore : latest.has_more;

  // ── Scroll: abre abajo (lo último); al sumar anteriores, la vista no salta ──
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const keepFromBottomRef = React.useRef<number | null>(null);

  React.useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (keepFromBottomRef.current != null) {
      el.scrollTop = el.scrollHeight - keepFromBottomRef.current;
      keepFromBottomRef.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const loadOlder = useAsyncAction(
    async () => {
      const first = messages[0];
      if (!first) return null;
      return fetchPatientWhatsappConversation(patientId, first.id);
    },
    {
      onSuccess: (page) => {
        if (!page) return;
        const el = scrollRef.current;
        keepFromBottomRef.current = el ? el.scrollHeight - el.scrollTop : null;
        setOlder((prev) => ({
          messages: [...page.messages, ...(prev?.messages ?? [])],
          hasMore: page.has_more,
        }));
      },
      errorTitle: t('loadOlderError'),
    },
  );

  const describeLoadError = (message: string) =>
    /FORBIDDEN|permiso|permission/i.test(message) ? t('forbidden') : message || t('loadError');

  // ── Estados ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-10 w-2/3 rounded-2xl" />
        <Skeleton className="ml-auto h-16 w-3/4 rounded-2xl" />
        <Skeleton className="h-10 w-1/2 rounded-2xl" />
        <Skeleton className="ml-auto h-12 w-2/3 rounded-2xl" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-destructive/40 px-4 py-8 text-center">
        <AlertTriangle className="h-5 w-5 text-destructive" />
        <p className="text-sm text-muted-foreground">{describeLoadError(loadError)}</p>
        <Button type="button" size="sm" variant="outline" onClick={() => reload()} loading={isRefreshing}>
          {t('retry')}
        </Button>
      </div>
    );
  }

  if (!latest.phone) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-center">
        <MessageCircle className="h-6 w-6 text-muted-foreground/60" />
        <p className="text-sm font-medium">{t('noPhone')}</p>
        <p className="max-w-sm text-xs text-muted-foreground">
          {isDependent ? t('noPhoneDependentHint') : t('noPhoneHint')}
        </p>
      </div>
    );
  }

  const status = latest.status;
  const pausedReasonText = status?.agent_paused
    ? status.paused_reason === 'patient_request'
      ? t('pausedPatientRequest')
      : status.paused_reason === 'staff_takeover'
        ? t('pausedStaffTakeover')
        : t('pausedOther')
    : null;

  return (
    <div className="space-y-3">
      {/* Cabecera: teléfono + actualizar */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{t('conversationWith')}</p>
          <p className="truncate text-sm font-medium tabular-nums">{formatPhoneNumber(latest.phone)}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => reload()}
          loading={isRefreshing}
          data-help-id="patients.btn.whatsapp-refresh"
        >
          {!isRefreshing && <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
          {t('refresh')}
        </Button>
      </div>

      {status?.agent_paused && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <PauseCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <span className="font-medium">{t('agentPaused')}</span>{' '}
            {pausedReasonText}
            {status.paused_at && <> · {t('since', { date: formatUtcDateTime(status.paused_at) })}</>}
          </p>
        </div>
      )}

      {latest.shared_with_count > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <Users className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{t('sharedPhone', { count: latest.shared_with_count })}</p>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-center">
          <MessageCircle className="h-6 w-6 text-muted-foreground/60" />
          <p className="text-sm font-medium">{t('empty')}</p>
          <p className="max-w-sm text-xs text-muted-foreground">{t('emptyHint')}</p>
        </div>
      ) : (
        <div
          ref={scrollRef}
          data-help-id="patients.section.whatsapp-conversation"
          className="h-[min(60vh,560px)] overflow-y-auto rounded-xl border border-border bg-muted/20 px-3 py-3"
        >
          {hasMore && (
            <div className="mb-3 flex justify-center">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => loadOlder.run()}
                loading={loadOlder.isPending}
                data-help-id="patients.btn.whatsapp-load-older"
              >
                {t('loadOlder')}
              </Button>
            </div>
          )}
          <ConversationMessages messages={messages} locale={locale} />
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">{t('footnote')}</p>
    </div>
  );
}

function ConversationMessages({ messages, locale }: { messages: WhatsappConversationMessage[]; locale: string }) {
  const t = useTranslations('UsersPage.whatsapp');

  // Hora local de cada mensaje y si abre un día nuevo (separador "Jueves, 10/12/2026").
  const rows = React.useMemo(() => {
    const parsed = messages.map((message) => {
      const at = parseUtcInstant(message.created_at);
      return { message, at, day: at ? format(at, 'yyyy-MM-dd') : '' };
    });
    // Último día con fecha antes de cada fila (los mensajes sin fecha no cortan el grupo).
    const daysBefore = parsed.reduce<string[]>((acc, row, i) => {
      acc.push(i === 0 ? '' : parsed[i - 1].day || acc[i - 1]);
      return acc;
    }, []);
    return parsed.map((row, i) => ({ ...row, showDay: !!row.day && row.day !== daysBefore[i] }));
  }, [messages]);

  return (
    <ol className="space-y-2">
      {rows.map(({ message, at, day, showDay }) => {
        return (
          <React.Fragment key={message.id}>
            {showDay && (
              <li className="sticky top-0 z-10 flex justify-center py-1">
                <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground shadow-sm">
                  {formatDisplayDateWithWeekday(day, locale)}
                </span>
              </li>
            )}
            <MessageBubble message={message} time={at ? format(at, 'HH:mm') : ''} senderLabel={t(SENDER_LABEL_KEYS[message.sender])} />
          </React.Fragment>
        );
      })}
    </ol>
  );
}

const SENDER_LABEL_KEYS: Record<WhatsappMessageSender, 'senderBot' | 'senderHuman' | 'senderPatient'> = {
  bot: 'senderBot',
  human: 'senderHuman',
  patient: 'senderPatient',
};

function MessageBubble({ message, time, senderLabel }: { message: WhatsappConversationMessage; time: string; senderLabel: string }) {
  const t = useTranslations('UsersPage.whatsapp');
  const isPatient = message.sender === 'patient';
  const isBot = message.sender === 'bot';
  const isAudio = message.media_kind === 'audio';
  const text = isAudio ? stripAudioPrefix(message.text) : message.text;
  const SenderIcon = isBot ? Bot : isPatient ? UserIcon : Users;

  return (
    <li className={cn('flex', isPatient ? 'justify-start' : 'justify-end')}>
      <div
        className={cn(
          'max-w-[85%] rounded-2xl border px-3 py-2 shadow-sm sm:max-w-[75%]',
          isPatient && 'rounded-tl-sm border-border bg-background',
          isBot && 'rounded-tr-sm border-primary/20 bg-primary/10',
          message.sender === 'human' && 'rounded-tr-sm border-emerald-500/25 bg-emerald-500/10',
        )}
      >
        <div
          className={cn(
            'mb-0.5 flex items-center gap-1 text-[11px] font-semibold',
            isPatient && 'text-muted-foreground',
            isBot && 'text-primary',
            message.sender === 'human' && 'text-emerald-700 dark:text-emerald-400',
          )}
        >
          <SenderIcon className="h-3 w-3" />
          <span>{senderLabel}</span>
          {isAudio && (
            <span className="ml-1 inline-flex items-center gap-0.5 font-normal text-muted-foreground">
              <Mic className="h-3 w-3" />
              {t('audioTranscribed')}
            </span>
          )}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm">{text}</p>
        {time && <p className="mt-0.5 text-right text-[10px] tabular-nums text-muted-foreground">{time}</p>}
      </div>
    </li>
  );
}
