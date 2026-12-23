'use client';

import { Button } from '@/components/ui/button';

import type { LabCatalogAttribute } from '@/lib/types';

interface LabOptionChipsProps {
  attribute: LabCatalogAttribute;
  /** null = todas. */
  value: string[] | null;
  /** null = todas; vacío = ninguna. */
  onChange: (value: string[] | null) => void;
  label: string;
  disabled?: boolean;
}

/** Opciones de una especificación que se admiten: cada una se prende o se apaga. */
export function LabOptionChips({ attribute, value, onChange, label, disabled }: LabOptionChipsProps) {
  const options = attribute.options.filter((o) => o.is_active);

  const toggle = (code: string) => {
    // Las desactivadas que ya se admitían se conservan, por si se reactivan.
    const current = value ?? attribute.options.map((o) => o.code);
    const next = current.includes(code) ? current.filter((c) => c !== code) : [...current, code];
    if (attribute.options.every((o) => next.includes(o.code))) onChange(null);
    else onChange(next.some((c) => options.some((o) => o.code === c)) ? next : []);
  };

  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const isOn = !value || value.includes(o.code);
        return (
          <Button key={o.id} type="button" size="sm" className="h-8" variant={isOn ? 'default' : 'outline'} aria-pressed={isOn} onClick={() => toggle(o.code)} disabled={disabled}>
            {o.label}
          </Button>
        );
      })}
    </div>
  );
}
