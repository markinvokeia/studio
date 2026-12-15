'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { LAB_CLARIFICATION_REASONS } from './lab-request-status-dialogs';

import { formatUtcDateTime } from '@/lib/utils';

import type { LabRequestEvent } from '@/lib/types';

const EVENT_TYPES = [
  'created', 'updated', 'item_added', 'item_updated', 'item_removed', 'clarification_requested', 'clarification_resolved',
  'validated', 'reopened', 'cancelled', 'attachment_added', 'attachment_removed', 'work_order_created',
  'received', 'study_order_cancelled',
];
/** Los que suelen venir de a varios al guardar: seguidos, son un solo renglón. Los de estado no se juntan. */
const GROUPED = new Set(['updated', 'item_added', 'item_updated', 'item_removed', 'attachment_added', 'attachment_removed', 'work_order_created']);
const HOUR_MS = 3_600_000;

/** Junta los eventos seguidos del mismo tipo, de la misma persona y con menos de una hora entre uno y otro. */
function groupEvents(events: LabRequestEvent[]): LabRequestEvent[][] {
  const groups: LabRequestEvent[][] = [];
  events.forEach((event) => {
    const group = groups[groups.length - 1];
    const last = group?.[group.length - 1];
    const near = last && Math.abs(Date.parse(last.created_at) - Date.parse(event.created_at)) < HOUR_MS;
    if (near && GROUPED.has(event.type) && last.type === event.type && last.actor_name === event.actor_name) group.push(event);
    else groups.push([event]);
  });
  return groups;
}

/** Qué pasó con la solicitud, de lo más nuevo a lo más viejo. */
export function LabRequestHistory({ events }: { events: LabRequestEvent[] }) {
  const t = useTranslations('LabRequestsPage.event');
  const tReason = useTranslations('LabRequestsPage.reason');

  const extraOf = (event: LabRequestEvent) => {
    const meta = event.metadata as Record<string, string | undefined>;
    return [
      meta.work_order_number, meta.study_order_number, meta.product, meta.responsible_name, meta.file_name,
      meta.reason && (LAB_CLARIFICATION_REASONS as string[]).includes(meta.reason) ? tReason(meta.reason) : undefined,
      meta.note,
    ].filter(Boolean).join(' · ');
  };

  return (
    <ol data-help-id="lab-requests.section.history" className="ml-1 space-y-3 border-l border-border py-1">
      {groupEvents(events).map((group) => {
        const [event] = group;
        const extras = Array.from(new Set(group.map(extraOf).filter(Boolean)));
        return (
          <li key={event.id} className="relative pl-4 text-sm">
            <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
            <p className="break-words">
              <span className="font-medium">{EVENT_TYPES.includes(event.type) ? t(event.type, { count: group.length }) : event.type}</span>
              {extras.length > 0 && <span className="text-muted-foreground"> · {extras.join(group.length > 1 ? ', ' : ' · ')}</span>}
            </p>
            <p className="text-xs text-muted-foreground">{[event.actor_name, formatUtcDateTime(event.created_at)].filter(Boolean).join(' · ')}</p>
          </li>
        );
      })}
    </ol>
  );
}
