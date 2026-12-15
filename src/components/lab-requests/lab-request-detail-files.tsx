'use client';

import * as React from 'react';
import { ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { LabRequestFileList, LabRequestFileUpload } from './lab-request-files';

import type { LabRequestAttachment, LabRequestDetail, LabRequestLink } from '@/lib/types';

/** Destino «todo el pedido» (Radix Select no admite un valor vacío). */
const GENERAL = 'request';

interface LabRequestFilesTabProps {
  detail: LabRequestDetail;
  canEdit: boolean;
  onChanged: (detail: LabRequestDetail) => void;
}

/** Todos los archivos y links, agrupados por trabajo, con una sola zona para agregar. */
export function LabRequestFilesTab({ detail, canEdit, onChanged }: LabRequestFilesTabProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const tFiles = useTranslations('LabRequestsPage.files');
  const [uploading, setUploading] = React.useState(false);

  // Mientras nadie elija otro, el trabajo al que le falta un archivo o, si hay uno solo, ese.
  const [chosen, setChosen] = React.useState<string | null>(null);
  const suggested = detail.missing.find((m) => m.code === 'file' && detail.items.some((i) => i.id === m.item_id))?.item_id
    ?? (detail.items.length === 1 ? detail.items[0].id : GENERAL);
  const destination = chosen && (chosen === GENERAL || detail.items.some((i) => i.id === chosen)) ? chosen : suggested;

  const itemIds = new Set(detail.items.map((i) => i.id));
  const groups: { id: string; label: string; attachments: LabRequestAttachment[]; links: LabRequestLink[] }[] = [
    {
      id: GENERAL,
      label: t('wholeOrder'),
      attachments: detail.attachments,
      links: detail.external_links.filter((l) => !l.item_id || !itemIds.has(l.item_id)),
    },
    ...detail.items.map((item, index) => ({
      id: item.id,
      label: `${index + 1}. ${item.product_name}`,
      attachments: item.attachments,
      links: detail.external_links.filter((l) => l.item_id === item.id),
    })),
  ];
  const shown = groups.filter((g) => g.attachments.length > 0 || g.links.length > 0);

  return (
    <div className="space-y-4">
      {canEdit && (
        <LabRequestFileUpload
          requestId={detail.id}
          itemId={destination === GENERAL ? null : destination}
          onChanged={onChanged}
          onUploadingChange={setUploading}
        >
          {detail.items.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="lab-file-destination" className="text-sm">{t('addTo')}</Label>
              <Select value={destination} onValueChange={(v) => { if (v) setChosen(v); }} disabled={uploading}>
                <SelectTrigger id="lab-file-destination" data-help-id="lab-requests.field.file-destination" className="h-9 w-auto min-w-[12rem] max-w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
        </LabRequestFileUpload>
      )}
      {shown.length === 0 && <p className="text-sm text-muted-foreground">{tFiles('empty')}</p>}
      {shown.map((group) => (
        <section key={group.id} className="space-y-1.5">
          <h4 className="text-sm font-semibold">{group.label}</h4>
          <LabRequestFileList requestId={detail.id} attachments={group.attachments} canEdit={canEdit} disabled={uploading} onChanged={onChanged} />
          {group.links.map((link, i) => (
            <a key={`${link.url}-${i}`} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm text-primary hover:underline">
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{link.label || link.url}</span>
            </a>
          ))}
        </section>
      ))}
    </div>
  );
}
