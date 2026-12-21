'use client';

import * as React from 'react';
import { format } from 'date-fns';
import {
  AlertTriangle,
  Bot,
  ChevronDown,
  FileText,
  FlaskConical,
  ImageIcon,
  Paperclip,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  SendHorizontal,
  User as UserIcon,
  UserRoundCog,
  Wrench,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  createSandboxSession,
  fetchSandboxConversation,
  resumeSandboxSession,
  SANDBOX_FILE_LIMITS,
  sandboxErrorCode,
  sendSandboxMessage,
  waitForSandboxReply,
} from '@/components/whatsapp-agent/agent-sandbox-api';
import { AgentSandboxTargetPicker, type SandboxTarget } from '@/components/whatsapp-agent/agent-sandbox-target-picker';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/lib/error-utils';
import { formatPhoneNumber } from '@/lib/phone-text';
import { cn, parseUtcInstant } from '@/lib/utils';
import { isAbortError } from '@/services/api';

import type {
  WhatsappSandboxAttachment,
  WhatsappSandboxConfigOverride,
  WhatsappSandboxMessage,
  WhatsappSandboxSession,
  WhatsappSandboxStep,
  WhatsappSandboxWarning,
} from '@/lib/types';

/** Mismo tope que aplica el workflow al texto del mensaje. */
const MESSAGE_MAX_LENGTH = 4000;

const KNOWN_ERROR_CODES = [
  'WA_SANDBOX_FORBIDDEN',
  'WA_SANDBOX_INVALID_TARGET',
  'WA_SANDBOX_SESSION_NOT_FOUND',
  'WA_SANDBOX_EMPTY_MESSAGE',
  'WA_SANDBOX_LOAD_FAILED',
] as const;

interface OutgoingMessage {
  text: string;
  files: File[];
}

interface AgentSandboxPanelProps {
  /** Config del formulario tal como está (con lo que todavía no se guardó). */
  draftConfig: WhatsappSandboxConfigOverride;
  /** El formulario tiene cambios sin guardar en lo que lee el agente. */
  hasUnsavedChanges: boolean;
  onClose?: () => void;
  className?: string;
}

/**
 * "Probar agente": se le escribe al agente de WhatsApp como un paciente (o un número sin registrar),
 * sin pasar por WhatsApp. Es el mismo agente que atiende a los pacientes, así que lo que hace
 * (agendar, cancelar, registrar) es real.
 */
export function AgentSandboxPanel({ draftConfig, hasUnsavedChanges, onClose, className }: AgentSandboxPanelProps) {
  const t = useTranslations('WhatsAppAgentSandbox');
  const tCommon = useTranslations('Common');
  const { toast } = useToast();

  const [session, setSession] = React.useState<WhatsappSandboxSession | null>(null);
  const [messages, setMessages] = React.useState<WhatsappSandboxMessage[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [choosingTarget, setChoosingTarget] = React.useState(false);
  const [text, setText] = React.useState('');
  /** Texto enviado que todavía no confirmó el servidor (se muestra mientras el agente piensa). */
  const [outgoing, setOutgoing] = React.useState<OutgoingMessage | null>(null);
  /** Foto o PDF de una orden de estudio, todavía sin enviar. */
  const [files, setFiles] = React.useState<File[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [useDraft, setUseDraft] = React.useState(true);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const describeError = React.useCallback(
    (error: unknown) => {
      const code = sandboxErrorCode(error);
      if (code && (KNOWN_ERROR_CODES as readonly string[]).includes(code)) return t(`errors.${code}` as 'errors.WA_SANDBOX_FORBIDDEN');
      return getErrorMessage(error) || tCommon('genericError');
    },
    [t, tCommon],
  );

  const load = React.useCallback(
    async (sessionId: string | null, signal?: AbortSignal) => {
      setLoadError(null);
      try {
        const conversation = await fetchSandboxConversation(sessionId, signal);
        if (signal?.aborted) return;
        setSession(conversation.session);
        setMessages(conversation.messages);
      } catch (error) {
        if (signal?.aborted || isAbortError(error)) return;
        setLoadError(describeError(error));
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [describeError],
  );

  // Al abrir: retoma la última conversación de prueba del usuario.
  React.useEffect(() => {
    const controller = new AbortController();
    load(null, controller.signal);
    return () => controller.abort();
  }, [load]);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, outgoing]);

  const openSession = useAsyncAction((target: SandboxTarget) => createSandboxSession(target), {
    onSuccess: (created) => {
      setSession(created);
      setMessages([]);
      setOutgoing(null);
      setFiles([]);
      setChoosingTarget(false);
      requestAnimationFrame(() => textareaRef.current?.focus());
    },
    describeError,
  });

  /** Último mensaje enviado: si falla, vuelve al cuadro para no perderlo. */
  const outgoingRef = React.useRef<OutgoingMessage | null>(null);

  const send = useAsyncAction(
    async (sessionId: string, message: OutgoingMessage) => {
      outgoingRef.current = message;
      setOutgoing(message);
      const override = hasUnsavedChanges && useDraft ? draftConfig : null;
      const lastSeenId = messages.reduce((max, m) => Math.max(max, m.id), 0);
      try {
        return await sendSandboxMessage(sessionId, message.text, override, message.files);
      } catch (error) {
        // Con código, el workflow lo rechazó. Sin código se cortó la conexión y el agente puede seguir
        // trabajando: se espera su respuesta en vez de invitar a reenviar (duplicaría la orden).
        if (sandboxErrorCode(error)) throw error;
        const conversation = await waitForSandboxReply(sessionId, lastSeenId).catch(() => null);
        if (!conversation) throw error;
        return conversation;
      }
    },
    {
      onSuccess: (reply) => {
        setOutgoing(null);
        if ('messages' in reply) {
          setMessages(reply.messages);
          setSession(reply.session);
          return;
        }
        setMessages((prev) => [
          ...prev,
          ...(reply.patientMessage ? [reply.patientMessage] : []),
          ...(reply.message ? [reply.message] : []),
        ]);
        setSession((prev) => (prev ? { ...prev, agent_paused: reply.agentPaused } : prev));
        requestAnimationFrame(() => textareaRef.current?.focus());
      },
      onError: () => {
        const lost = outgoingRef.current;
        setOutgoing(null);
        if (!lost) return;
        setText((current) => current || lost.text);
        setFiles((current) => (current.length > 0 ? current : lost.files));
      },
      describeError,
    },
  );

  const resume = useAsyncAction((sessionId: string) => resumeSandboxSession(sessionId), {
    onSuccess: (updated) => {
      setSession(updated);
      toast({ title: t('toast.resumed') });
    },
    describeError,
  });

  const restartTarget: SandboxTarget | null = session
    ? session.patient_id
      ? { patientId: session.patient_id }
      : session.phone
        ? { phone: session.phone }
        : null
    : null;

  const busy = send.isPending || openSession.isPending || resume.isPending;
  const showPicker = !session || choosingTarget;

  const submit = () => {
    const message = text.trim();
    if (!session || (!message && files.length === 0) || busy) return;
    setText('');
    setFiles([]);
    send.run(session.id, { text: message, files });
  };

  const addFiles = (picked: File[]) => {
    const accepted: File[] = [];
    const reject = (description: string) => toast({ variant: 'destructive', title: t('attach.rejected'), description });
    for (const file of picked) {
      if (!(SANDBOX_FILE_LIMITS.mimeTypes as readonly string[]).includes(file.type)) reject(t('attach.badFormat', { name: file.name }));
      else if (file.size > SANDBOX_FILE_LIMITS.maxBytes) reject(t('attach.tooLarge', { name: file.name }));
      else accepted.push(file);
    }
    if (files.length + accepted.length > SANDBOX_FILE_LIMITS.maxFiles) reject(t('attach.tooMany', { max: SANDBOX_FILE_LIMITS.maxFiles }));
    setFiles([...files, ...accepted].slice(0, SANDBOX_FILE_LIMITS.maxFiles));
  };

  return (
    <section
      className={cn('flex h-full min-h-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm', className)}
      data-help-id="system.whatsapp-agent.section.sandbox"
      aria-label={t('title')}
    >
      {/* Cabecera */}
      <header className="flex items-start gap-2 border-b px-4 py-3">
        <div className="header-icon-circle mt-0.5 shrink-0">
          <FlaskConical className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold leading-tight">{t('title')}</h2>
          <p className="text-xs text-muted-foreground">{t('subtitle')}</p>
        </div>
        {onClose && (
          <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={onClose} aria-label={t('close')}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </header>

      {/* Alert ya es w-full: el espacio va en el contenedor (un margen lo haría más ancho que el panel). */}
      <div className="px-3 pt-3">
        <Alert className="border-amber-300/60 bg-amber-50 py-2 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 [&>svg]:text-amber-600">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="text-xs">{t('realActionsNotice')}</AlertDescription>
        </Alert>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-4" aria-busy="true">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-2/3 rounded-2xl" />
          <Skeleton className="ml-auto h-14 w-3/4 rounded-2xl" />
        </div>
      ) : loadError ? (
        <div className="m-4 flex flex-col items-center gap-3 rounded-xl border border-dashed border-destructive/40 px-4 py-8 text-center">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          <p className="text-sm text-muted-foreground">{loadError}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => { setIsLoading(true); load(session?.id ?? null); }}>
            {tCommon('retry')}
          </Button>
        </div>
      ) : showPicker ? (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-medium">{t('picker.title')}</p>
            {session && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setChoosingTarget(false)} disabled={openSession.isPending}>
                {tCommon('cancel')}
              </Button>
            )}
          </div>
          <AgentSandboxTargetPicker onPick={(target) => openSession.run(target)} busy={openSession.isPending} />
        </div>
      ) : (
        <>
          {/* Como quién se escribe */}
          <div className="space-y-2 border-b px-4 py-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {session.patient_name || (session.phone ? formatPhoneNumber(session.phone) : t('unknownTarget'))}
                </p>
                <p className="text-xs text-muted-foreground">
                  {session.identity_mode === 'patient'
                    ? t('identityByRecord')
                    : session.patient_id
                      ? t('identityByPhone', { phone: formatPhoneNumber(session.phone ?? '') })
                      : t('identityNewNumber', { phone: formatPhoneNumber(session.phone ?? '') })}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 shrink-0"
                onClick={() => setChoosingTarget(true)}
                disabled={busy}
                data-help-id="system.whatsapp-agent.btn.sandbox-change-target"
              >
                <UserRoundCog className="mr-1.5 h-3.5 w-3.5" />
                {t('changeTarget')}
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-8 w-8 shrink-0"
                onClick={() => restartTarget && openSession.run(restartTarget)}
                disabled={busy || !restartTarget}
                loading={openSession.isPending}
                aria-label={t('restart')}
                title={t('restart')}
                data-help-id="system.whatsapp-agent.btn.sandbox-restart"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>

            {session.warnings.map((warning) => (
              <WarningLine key={warning.code} warning={warning} />
            ))}

            {hasUnsavedChanges && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
                <Label htmlFor="sandbox-use-draft" className="text-xs font-normal leading-snug">
                  {useDraft ? t('draftOn') : t('draftOff')}
                </Label>
                <Switch
                  id="sandbox-use-draft"
                  checked={useDraft}
                  onCheckedChange={setUseDraft}
                  disabled={send.isPending}
                  data-help-id="system.whatsapp-agent.field.sandbox-use-draft"
                />
              </div>
            )}
          </div>

          {/* Conversación */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto bg-muted/20 px-3 py-3"
            data-help-id="system.whatsapp-agent.section.sandbox-conversation"
            aria-live="polite"
          >
            {messages.length === 0 && !outgoing ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-4 py-8 text-center">
                <Bot className="h-6 w-6 text-muted-foreground/60" />
                <p className="text-sm font-medium">{t('empty')}</p>
                <p className="max-w-xs text-xs text-muted-foreground">{t('emptyHint')}</p>
              </div>
            ) : (
              <ol className="space-y-2">
                {messages.map((message) => (
                  <SandboxBubble key={message.id} message={message} />
                ))}
                {outgoing && (
                  <>
                    <SandboxBubble message={outgoingBubble(outgoing)} />
                    {!session.agent_paused && <TypingBubble />}
                  </>
                )}
              </ol>
            )}
          </div>

          {session.agent_paused && (
            <div className="flex items-center gap-2 border-t bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
              <PauseCircle className="h-4 w-4 shrink-0" />
              <p className="flex-1">{t('paused')}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 bg-background"
                onClick={() => resume.run(session.id)}
                loading={resume.isPending}
                disabled={busy}
                data-help-id="system.whatsapp-agent.btn.sandbox-resume"
              >
                {!resume.isPending && <PlayCircle className="mr-1.5 h-3.5 w-3.5" />}
                {t('resume')}
              </Button>
            </div>
          )}

          {/* Archivos por enviar */}
          {files.length > 0 && (
            <div className="space-y-2 border-t px-3 pt-3" data-help-id="system.whatsapp-agent.section.sandbox-files">
              <ul className="flex flex-wrap gap-1.5">
                {files.map((file, index) => (
                  <li key={`${file.name}-${file.lastModified}-${index}`} className="flex max-w-full items-center gap-1 rounded-lg border bg-muted/40 py-1 pl-2 pr-1 text-xs">
                    <AttachmentName name={file.name} mime={file.type} />
                    <button
                      type="button"
                      className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                      disabled={busy}
                      aria-label={t('attach.remove', { name: file.name })}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] leading-snug text-muted-foreground">{t('attach.hint')}</p>
            </div>
          )}

          {/* Escribir */}
          <form
            className={cn('flex items-end gap-2 p-3', files.length === 0 && 'border-t')}
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={SANDBOX_FILE_LIMITS.mimeTypes.join(',')}
              className="hidden"
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []));
                // Para poder volver a elegir el mismo archivo.
                event.target.value = '';
              }}
            />
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-10 w-10 shrink-0"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy || session.agent_paused || files.length >= SANDBOX_FILE_LIMITS.maxFiles}
              aria-label={t('attach.button')}
              title={session.agent_paused ? t('attach.pausedHint') : t('attach.button')}
              data-help-id="system.whatsapp-agent.btn.sandbox-attach"
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            {/* Textarea va dentro de un contenedor propio (dictado): el ancho se le da desde afuera. */}
            <div className="min-w-0 flex-1">
            <Textarea
              ref={textareaRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  submit();
                }
              }}
              placeholder={t('placeholder')}
              maxLength={MESSAGE_MAX_LENGTH}
              rows={2}
              className="min-h-[44px] w-full resize-none text-sm"
              disabled={openSession.isPending}
              aria-label={t('placeholder')}
              data-help-id="system.whatsapp-agent.field.sandbox-message"
            />
            </div>
            <Button
              type="submit"
              size="icon"
              className="h-10 w-10 shrink-0"
              disabled={(!text.trim() && files.length === 0) || busy}
              loading={send.isPending}
              aria-label={t('send')}
              data-help-id="system.whatsapp-agent.btn.sandbox-send"
            >
              <SendHorizontal className="h-4 w-4" />
            </Button>
          </form>
          {send.isPending && (
            <p className="-mt-2 px-3 pb-2 text-[11px] text-muted-foreground">
              <RefreshCw className="mr-1 inline h-3 w-3 animate-spin" />
              {outgoing && outgoing.files.length > 0 ? t('attach.reading') : t('thinking')}
            </p>
          )}
        </>
      )}
    </section>
  );
}

function WarningLine({ warning }: { warning: WhatsappSandboxWarning }) {
  const t = useTranslations('WhatsAppAgentSandbox.warnings');
  const text =
    warning.code === 'shared_phone'
      ? t('shared_phone', { count: warning.count ?? 2 })
      : warning.code === 'resolves_to_other' || warning.code === 'number_registered'
        ? t(warning.code, { name: warning.name ?? '' })
        : t(warning.code);
  return (
    <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{text}</span>
    </p>
  );
}

function TypingBubble() {
  const t = useTranslations('WhatsAppAgentSandbox');
  return (
    <li className="flex justify-start">
      <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border border-border bg-background px-3 py-2.5 shadow-sm" aria-label={t('thinking')}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </div>
    </li>
  );
}

/** El mensaje recién enviado, mientras el servidor no lo confirma. */
const outgoingBubble = ({ text, files }: OutgoingMessage): WhatsappSandboxMessage => ({
  id: -1,
  sender: 'patient',
  text,
  attachments: files.map((file): WhatsappSandboxAttachment => ({ name: file.name, mime: file.type, size: file.size })),
  steps: [],
  error: null,
  created_at: '',
});

function AttachmentName({ name, mime }: { name: string; mime: string }) {
  const Icon = mime === 'application/pdf' ? FileText : ImageIcon;
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={name}>
      <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="truncate">{name}</span>
    </span>
  );
}

/** En la prueba el usuario es el paciente: sus mensajes a la derecha, el agente a la izquierda (como en su celular). */
function SandboxBubble({ message }: { message: WhatsappSandboxMessage }) {
  const t = useTranslations('WhatsAppAgentSandbox');
  const at = message.created_at ? parseUtcInstant(message.created_at) : null;
  const time = at ? format(at, 'HH:mm') : '';
  const isPatient = message.sender === 'patient';
  const isSystem = message.sender === 'system';

  return (
    <li className={cn('flex', isPatient ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[88%] rounded-2xl border px-3 py-2 shadow-sm',
          isPatient && 'rounded-tr-sm border-emerald-500/25 bg-emerald-500/10',
          message.sender === 'bot' && 'rounded-tl-sm border-border bg-background',
          isSystem && 'rounded-tl-sm border-destructive/30 bg-destructive/5',
          message.id < 0 && 'opacity-70',
        )}
      >
        <div
          className={cn(
            'mb-0.5 flex items-center gap-1 text-[11px] font-semibold',
            isPatient ? 'text-emerald-700 dark:text-emerald-400' : isSystem ? 'text-destructive' : 'text-primary',
          )}
        >
          {isPatient ? <UserIcon className="h-3 w-3" /> : isSystem ? <AlertTriangle className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
          <span>{isPatient ? t('senderPatient') : isSystem ? t('senderError') : t('senderBot')}</span>
        </div>
        {isSystem ? (
          <div className="space-y-1 text-sm">
            <p>{t('agentFailed')}</p>
            {message.error && <p className="break-words font-mono text-[11px] text-muted-foreground">{message.error}</p>}
          </div>
        ) : (
          <>
            {message.attachments.length > 0 && (
              <ul className="mb-1 space-y-1 text-xs">
                {message.attachments.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="rounded-md bg-background/60 px-2 py-1">
                    <AttachmentName name={file.name} mime={file.mime} />
                  </li>
                ))}
              </ul>
            )}
            {message.text && <WhatsAppText text={message.text} />}
          </>
        )}
        {message.steps.length > 0 && <StepsList steps={message.steps} />}
        {time && <p className="mt-0.5 text-right text-[10px] tabular-nums text-muted-foreground">{time}</p>}
      </div>
    </li>
  );
}

function StepsList({ steps }: { steps: WhatsappSandboxStep[] }) {
  const t = useTranslations('WhatsAppAgentSandbox');
  return (
    <Collapsible className="mt-2 border-t pt-1.5">
      <CollapsibleTrigger className="group flex w-full items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
        <Wrench className="h-3 w-3" />
        {t('steps', { count: steps.length })}
        <ChevronDown className="ml-auto h-3 w-3 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="mt-1.5 space-y-1.5">
          {steps.map((step, index) => (
            <li key={index} className="rounded-md border bg-muted/40 p-2">
              <Badge variant="secondary" className="mb-1 font-mono text-[10px]">{step.tool || '?'}</Badge>
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{t('stepInput')}</p>
              <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px]">
                {formatJson(step.input)}
              </pre>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{t('stepOutput')}</p>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px]">
                {formatJson(step.output)}
              </pre>
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}

function formatJson(value: unknown): string {
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return JSON.stringify(value ?? null, null, 2);
}

/** *negrita*, _cursiva_ y ~tachado~ como los muestra WhatsApp. */
function WhatsAppText({ text }: { text: string }) {
  const parts = React.useMemo(() => {
    const out: React.ReactNode[] = [];
    const re = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~)/g;
    let last = 0;
    let match: RegExpExecArray | null;
    let key = 0;
    while ((match = re.exec(text))) {
      if (match.index > last) out.push(text.slice(last, match.index));
      const token = match[0];
      const inner = token.slice(1, -1);
      if (token[0] === '*') out.push(<strong key={key++}>{inner}</strong>);
      else if (token[0] === '_') out.push(<em key={key++}>{inner}</em>);
      else out.push(<s key={key++}>{inner}</s>);
      last = match.index + token.length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }, [text]);
  return <p className="whitespace-pre-wrap break-words text-sm">{parts}</p>;
}
