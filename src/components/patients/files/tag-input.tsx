'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import { fetchPatientFileTags } from '@/services/patient-files';

let catalogPromise: Promise<string[]> | null = null;
/** Etiquetas que ya usa la clínica (una vez por página; se suman las nuevas) */
export function useTagCatalog(enabled = true) {
  const [tags, setTags] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (!enabled) return;
    catalogPromise ??= fetchPatientFileTags().catch(() => {
      catalogPromise = null;
      return [];
    });
    let active = true;
    catalogPromise.then((list) => { if (active) setTags(list); });
    return () => { active = false; };
  }, [enabled]);
  return tags;
}

export function rememberTags(tags: string[]) {
  if (!catalogPromise || !tags.length) return;
  catalogPromise = catalogPromise.then((list) => {
    const known = new Set(list.map((t) => t.toLowerCase()));
    return [...list, ...tags.filter((t) => !known.has(t.toLowerCase()))];
  });
}

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions?: string[];
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  'data-help-id'?: string;
  autoFocus?: boolean;
}

const MAX_TAGS = 20;

/** Etiquetas libres: Enter o coma agrega, Retroceso borra la última, sugiere las de la clínica */
export function TagInput({ value, onChange, suggestions = [], disabled, placeholder, className, compact, autoFocus, ...rest }: TagInputProps) {
  const t = useTranslations('PatientFiles');
  const [text, setText] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listId = React.useId();

  const lower = new Set(value.map((v) => v.toLowerCase()));
  const query = text.trim().toLowerCase();
  const options = suggestions
    .filter((s) => !lower.has(s.toLowerCase()) && (!query || s.toLowerCase().includes(query)))
    .slice(0, 8);

  const add = (raw: string) => {
    const tag = raw.trim().slice(0, 60);
    if (!tag || lower.has(tag.toLowerCase()) || value.length >= MAX_TAGS) {
      setText('');
      return;
    }
    onChange([...value, tag]);
    setText('');
    setActive(0);
  };

  return (
    <div className={cn('relative', className)}>
      <div
        className={cn(
          'flex min-h-9 w-full flex-wrap items-center gap-1 rounded-md border border-input bg-background px-2 py-1 text-sm focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1',
          compact && 'min-h-8 py-0.5',
          disabled && 'cursor-not-allowed opacity-60',
        )}
        onClick={() => inputRef.current?.focus()}
      >
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary dark:bg-link/15 dark:text-link">
            {tag}
            {!disabled && (
              <button
                type="button"
                className="rounded-full hover:bg-primary/20"
                onClick={(e) => { e.stopPropagation(); onChange(value.filter((v) => v !== tag)); }}
                aria-label={t('tags.remove', { tag })}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ))}
        <input
          ref={inputRef}
          data-help-id={rest['data-help-id']}
          value={text}
          disabled={disabled || value.length >= MAX_TAGS}
          autoFocus={autoFocus}
          placeholder={value.length ? '' : placeholder ?? t('tags.placeholder')}
          className="min-w-[6rem] flex-1 bg-transparent py-0.5 outline-none placeholder:text-muted-foreground"
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls={listId}
          aria-label={t('tags.label')}
          onFocus={() => setOpen(true)}
          onBlur={() => { setTimeout(() => setOpen(false), 120); if (text.trim()) add(text); }}
          onChange={(e) => {
            const next = e.target.value;
            if (next.includes(',')) {
              next.split(',').slice(0, -1).forEach(add);
              setText(next.split(',').at(-1) ?? '');
            } else setText(next);
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              add(open && options[active] && query ? options[active] : text);
            } else if (e.key === 'Backspace' && !text && value.length) {
              onChange(value.slice(0, -1));
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((i) => Math.min(options.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (e.key === 'Escape' && open) {
              e.stopPropagation();
              setOpen(false);
            }
          }}
        />
      </div>
      {open && options.length > 0 && !disabled && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-auto rounded-md border bg-popover p-1 text-sm text-popover-foreground shadow-md">
          {options.map((option, i) => (
            <li
              key={option}
              role="option"
              aria-selected={i === active}
              className={cn('cursor-pointer rounded px-2 py-1', i === active && 'bg-accent text-accent-foreground')}
              onMouseDown={(e) => { e.preventDefault(); add(option); }}
              onMouseEnter={() => setActive(i)}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
