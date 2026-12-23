import * as React from 'react';
import { useRouter } from 'next/navigation';

/**
 * Con cambios sin guardar, cualquier salida pregunta antes: `leave` para lo que pasa dentro de la página,
 * los enlaces de la app (el menú) y cerrar o recargar la pestaña.
 */
export function useLeaveGuard() {
  const router = useRouter();
  const dirtyRef = React.useRef(false);
  const setDirty = React.useCallback((dirty: boolean) => { dirtyRef.current = dirty; }, []);
  const [pending, setPending] = React.useState<(() => void) | null>(null);

  const leave = React.useCallback((action: () => void) => {
    if (dirtyRef.current) setPending(() => action);
    else action();
  }, []);

  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!dirtyRef.current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!link?.href || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      setPending(() => () => router.push(url.pathname + url.search + url.hash));
    };
    const onUnload = (event: BeforeUnloadEvent) => { if (dirtyRef.current) event.preventDefault(); };
    // En captura: antes de que lo tome el enlace de Next.
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [router]);

  return {
    leave,
    setDirty,
    isAsking: pending !== null,
    stay: () => setPending(null),
    discard: () => { dirtyRef.current = false; pending?.(); setPending(null); },
  };
}
