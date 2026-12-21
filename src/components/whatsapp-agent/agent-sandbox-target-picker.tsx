'use client';

import * as React from 'react';
import { AlertTriangle, Loader2, Phone, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { isValidPhoneNumber } from 'libphonenumber-js';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { PhoneInput } from '@/components/ui/phone-input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { useDebounce } from '@/hooks/use-debounce';
import { getErrorMessage } from '@/lib/error-utils';
import { formatPhoneNumber } from '@/lib/phone-text';
import api, { isAbortError } from '@/services/api';

import { API_ROUTES } from '@/constants/routes';

export interface SandboxPatientOption {
  id: string;
  name: string;
  phone: string;
  isDependent: boolean;
  isActive: boolean;
}

export type SandboxTarget = { patientId: string } | { phone: string };

function mapPatient(raw: any): SandboxPatientOption {
  return {
    id: String(raw.user_id ?? raw.id ?? ''),
    name: String(raw.name ?? ''),
    phone: String(raw.phone_number ?? ''),
    isDependent: (raw.is_dependent ?? raw.is_dependant) === true,
    isActive: raw.is_active !== false,
  };
}

async function searchPatients(term: string, signal: AbortSignal): Promise<SandboxPatientOption[]> {
  const responseData = await api.get(
    API_ROUTES.USERS,
    { search: term, filter_type: 'PACIENTE', page: '1', limit: '20' },
    undefined,
    { signal },
  );
  const envelope = Array.isArray(responseData) ? responseData[0] : responseData;
  const list = envelope?.json?.data ?? envelope?.data ?? (Array.isArray(responseData) ? responseData : []);
  return (Array.isArray(list) ? list : []).map(mapPatient).filter((p) => p.id);
}

interface AgentSandboxTargetPickerProps {
  /** Abre la conversación; mientras corre, el selector queda bloqueado. */
  onPick: (target: SandboxTarget) => void;
  busy: boolean;
}

/**
 * Con quién se escribe al agente: un paciente (búsqueda) o un número sin registrar. Un paciente sin
 * celular se puede elegir, pero se avisa: por WhatsApp nunca podría escribir.
 */
export function AgentSandboxTargetPicker({ onPick, busy }: AgentSandboxTargetPickerProps) {
  const t = useTranslations('WhatsAppAgentSandbox.picker');
  const [query, setQuery] = React.useState('');
  const debounced = useDebounce(query.trim(), 300);
  const [results, setResults] = React.useState<SandboxPatientOption[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [phone, setPhone] = React.useState('');
  const phoneValid = !!phone && isValidPhoneNumber(phone);

  React.useEffect(() => {
    if (!debounced) {
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }
    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);
    searchPatients(debounced, controller.signal)
      .then((found) => setResults(found))
      .catch((error) => {
        if (!isAbortError(error)) setSearchError(getErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsSearching(false);
      });
    return () => controller.abort();
  }, [debounced]);

  return (
    <Tabs defaultValue="patient" className="w-full" data-help-id="system.whatsapp-agent.section.sandbox-target">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="patient" disabled={busy}>
          <UserRound className="mr-1.5 h-3.5 w-3.5" />
          {t('tabPatient')}
        </TabsTrigger>
        <TabsTrigger value="number" disabled={busy}>
          <Phone className="mr-1.5 h-3.5 w-3.5" />
          {t('tabNumber')}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="patient" className="mt-3">
        <Command shouldFilter={false} className="rounded-lg border">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={t('searchPlaceholder')}
            disabled={busy}
            data-help-id="system.whatsapp-agent.field.sandbox-patient-search"
          />
          <CommandList className="max-h-64">
            {isSearching && (
              <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t('searching')}
              </div>
            )}
            {!isSearching && searchError && <p className="px-3 py-4 text-center text-xs text-destructive">{searchError}</p>}
            {!isSearching && !searchError && debounced && results.length === 0 && (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">{t('noResults')}</p>
            )}
            {!isSearching && !debounced && (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">{t('searchHint')}</p>
            )}
            {!isSearching && results.length > 0 && (
              <CommandGroup>
                {results.map((patient) => (
                  <CommandItem
                    key={patient.id}
                    value={patient.id}
                    disabled={busy}
                    onSelect={() => onPick({ patientId: patient.id })}
                    className="flex items-start gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{patient.name}</p>
                      {patient.phone ? (
                        <p className="text-xs tabular-nums text-muted-foreground">{formatPhoneNumber(patient.phone)}</p>
                      ) : (
                        <p className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="h-3 w-3" />
                          {t('noPhone')}
                        </p>
                      )}
                    </div>
                    {patient.isDependent && <Badge variant="outline" className="shrink-0 text-[10px]">{t('dependent')}</Badge>}
                    {!patient.isActive && <Badge variant="secondary" className="shrink-0 text-[10px]">{t('inactive')}</Badge>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </TabsContent>

      <TabsContent value="number" className="mt-3 space-y-2">
        <p className="text-xs text-muted-foreground">{t('numberHint')}</p>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (phoneValid && !busy) onPick({ phone });
          }}
        >
          <PhoneInput
            value={phone}
            onChange={setPhone}
            disabled={busy}
            className="flex-1"
            aria-label={t('numberLabel')}
            data-help-id="system.whatsapp-agent.field.sandbox-number"
          />
          <Button type="submit" disabled={!phoneValid} loading={busy} data-help-id="system.whatsapp-agent.btn.sandbox-use-number">
            {t('useNumber')}
          </Button>
        </form>
      </TabsContent>
    </Tabs>
  );
}
