'use client';

import * as React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

interface ResizableSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  storageKey?: string;
  side?: 'left' | 'right';
  /** Open maximized to full screen by default (re-applied each time it opens). */
  defaultFullscreen?: boolean;
  /** Bump this number to force the sheet into fullscreen (e.g. when a host tab that needs
   *  the full width becomes active). The user can still restore afterwards via the toggle. */
  fullscreenSignal?: number;
  /** Escape does not close it: for long forms where closing by accident loses what was typed. */
  disableEscapeClose?: boolean;
  /**
   * Hides the fullscreen toggle (e.g. while the content shows its own expand button next to it,
   * where two expand/collapse icons side by side would be confusing).
   */
  hideFullscreenToggle?: boolean;
}

export function ResizableSheet({
  open,
  onOpenChange,
  children,
  defaultWidth = 800,
  minWidth = 480,
  maxWidth = 1200,
  storageKey = 'resizable-sheet-width',
  side = 'right',
  defaultFullscreen = false,
  fullscreenSignal,
  disableEscapeClose = false,
  hideFullscreenToggle = false,
}: ResizableSheetProps) {
  const [width, setWidth] = React.useState(defaultWidth);
  const [isResizing, setIsResizing] = React.useState(false);
  const [isFullscreen, setIsFullscreen] = React.useState(defaultFullscreen);
  const [isMobile, setIsMobile] = React.useState(false);
  const resizeRef = React.useRef<{ startX: number; startWidth: number } | null>(null);

  // Re-apply the default fullscreen preference each time the sheet is (re)opened.
  React.useEffect(() => {
    if (open && defaultFullscreen) setIsFullscreen(true);
  }, [open, defaultFullscreen]);

  // Host-driven fullscreen request: whenever the signal changes to a truthy value, maximize.
  React.useEffect(() => {
    if (fullscreenSignal) setIsFullscreen(true);
  }, [fullscreenSignal]);

  React.useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Load saved width from localStorage on mount
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedWidth = localStorage.getItem(storageKey);
      if (savedWidth) {
        const parsed = parseInt(savedWidth, 10);
        if (!isNaN(parsed) && parsed >= minWidth && parsed <= maxWidth) {
          setWidth(parsed);
        }
      }
    }
  }, [storageKey, minWidth, maxWidth]);

  // Save width to localStorage when it changes
  React.useEffect(() => {
    if (typeof window !== 'undefined' && !isResizing) {
      localStorage.setItem(storageKey, width.toString());
    }
  }, [width, storageKey, isResizing]);

  const handleResizeStart = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    resizeRef.current = {
      startX: e.clientX,
      startWidth: width,
    };
  }, [width]);

  const handleResizeMove = React.useCallback((e: MouseEvent) => {
    if (!isResizing || !resizeRef.current) return;

    const delta = side === 'right' 
      ? resizeRef.current.startX - e.clientX 
      : e.clientX - resizeRef.current.startX;
    
    const newWidth = Math.max(minWidth, Math.min(maxWidth, resizeRef.current.startWidth + delta));
    setWidth(newWidth);
  }, [isResizing, minWidth, maxWidth, side]);

  const handleResizeEnd = React.useCallback(() => {
    setIsResizing(false);
    resizeRef.current = null;
  }, []);

  // Add/remove global mouse event listeners during resize
  React.useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleResizeMove);
      document.addEventListener('mouseup', handleResizeEnd);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    } else {
      document.removeEventListener('mousemove', handleResizeMove);
      document.removeEventListener('mouseup', handleResizeEnd);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }

    return () => {
      document.removeEventListener('mousemove', handleResizeMove);
      document.removeEventListener('mouseup', handleResizeEnd);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, handleResizeMove, handleResizeEnd]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        onEscapeKeyDown={disableEscapeClose ? (e) => e.preventDefault() : undefined}
        className={cn(
          'flex flex-col p-0 gap-0 overflow-hidden transition-[width] duration-150',
          side === 'right' ? 'border-l' : 'border-r'
        )}
        style={(isFullscreen || isMobile)
          ? { width: '100vw', maxWidth: 'none' }
          : { width: `min(${width}px, calc(100vw - 2rem))`, maxWidth: 'none' }}
      >
        {/* Resize Handle — hidden in fullscreen or mobile */}
        {!isFullscreen && !isMobile && (
          <div
            className={cn(
              'absolute top-0 bottom-0 w-4 cursor-col-resize z-50 flex items-center justify-center group',
              side === 'right' ? 'left-0 -translate-x-1/2' : 'right-0 translate-x-1/2'
            )}
            onMouseDown={handleResizeStart}
          >
            <div className={cn(
              'w-1 h-12 rounded-full bg-border transition-colors',
              'group-hover:bg-primary/50 group-active:bg-primary',
              isResizing && 'bg-primary'
            )} />
          </div>
        )}

        {/* Fullscreen toggle button — hidden on mobile (already fullscreen) */}
        {!isMobile && !hideFullscreenToggle && (
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className={cn(
              'absolute z-50 top-4 flex items-center justify-center w-7 h-7 rounded-lg',
              'text-muted-foreground hover:text-foreground hover:bg-muted transition-colors',
              side === 'right' ? 'right-12' : 'left-12'
            )}
            title={isFullscreen ? 'Restore' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        )}

        {/* Content wrapper */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// Re-export other sheet components for convenience
export { SheetHeader, SheetTitle, SheetDescription, SheetFooter };
