'use client';

import * as React from 'react';

import { usePanelWidth } from '@/hooks/use-panel-width';
import { cn } from '@/lib/utils';

interface ChartOption<T extends string> {
  id: T;
  label: string;
  /** Ancho desde el que se lee bien: por debajo se elige la siguiente opción */
  minWidth: number;
}

interface ChartFrameProps<T extends string> {
  options: ChartOption<T>[];
  children: (mode: T, narrow: boolean) => React.ReactNode;
}

/** Recuadro del gráfico 2D: elige el dibujo que entra en el ancho que hay, salvo que la persona elija otro. */
export function ChartFrame<T extends string>({ options, children }: ChartFrameProps<T>) {
  const ref = React.useRef<HTMLDivElement>(null);
  const width = usePanelWidth(ref);
  const [picked, setPicked] = React.useState<T | null>(null);
  const mode = picked ?? (options.find((o) => width >= o.minWidth) ?? options[options.length - 1]).id;
  return (
    <div ref={ref} className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex shrink-0 gap-1 p-2 pr-12" role="group">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={mode === o.id} onClick={() => setPicked(o.id)}
            className={cn('h-7 rounded-full border px-2.5 text-xs text-muted-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', mode === o.id && 'border-primary bg-primary/10 dark:bg-primary font-medium text-foreground')}>{o.label}</button>
        ))}
      </div>
      {/* Las arcadas apiladas se achican para entrar las dos en el alto que hay */}
      <div className={cn('flex min-h-0 flex-1 overflow-auto px-3 pb-3 [container-type:size]', width < 640 && '[&_svg]:max-h-[47cqh]')}><div className="m-auto w-full">{width > 0 && children(mode, width < 640)}</div></div>
    </div>
  );
}
