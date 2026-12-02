'use client';

import * as React from 'react';
import { File as FileIcon, FileText, ImageOff } from 'lucide-react';

import { cn } from '@/lib/utils';

import type { PatientFile } from '@/lib/types';
import { usePatientFileUrl } from './use-file-url';

interface FileThumbProps {
  file: PatientFile;
  patientId: string;
  className?: string;
  /** Sin miniatura de Drive (recién subida o editada), una imagen se muestra con su contenido */
  loadContent?: boolean;
  iconClassName?: string;
}

/** Miniatura de un archivo: la de Drive, el contenido si es una imagen sin miniatura, o un ícono */
export function FileThumb({ file, patientId, className, loadContent = true, iconClassName }: FileThumbProps) {
  const [failed, setFailed] = React.useState(false);
  const needsContent = file.kind === 'image' && (!file.thumbnailUrl || failed) && loadContent;
  const contentUrl = usePatientFileUrl(needsContent ? file : null, patientId);
  const src = !failed && file.thumbnailUrl ? file.thumbnailUrl : needsContent ? contentUrl : null;

  React.useEffect(() => { setFailed(false); }, [file.thumbnailUrl]);

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- miniaturas de Drive o blobs locales
      <img
        src={src}
        alt={file.name}
        loading="lazy"
        draggable={false}
        referrerPolicy="no-referrer"
        className={cn('h-full w-full object-cover', className)}
        onError={() => setFailed(true)}
      />
    );
  }
  const Icon = file.kind === 'pdf' ? FileText : file.kind === 'image' ? ImageOff : FileIcon;
  return (
    <div className={cn('flex h-full w-full items-center justify-center bg-muted text-muted-foreground', className)}>
      <Icon className={cn('h-1/3 max-h-10 w-1/3 max-w-10', file.kind === 'pdf' && 'text-red-500', iconClassName)} aria-hidden />
    </div>
  );
}
