import * as React from 'react';
import type { RowSelectionState } from '@tanstack/react-table';

import { useDataLoader } from '@/hooks/use-data-loader';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { fetchLabCatalogAdmin } from '@/services/lab-requests';

import type { LabCatalog } from '@/lib/types';

const EMPTY: LabCatalog = { families: [], attributes: [], agreements: [], production_stages: [] };

/** Fila seleccionada cuando se está creando. */
export const LAB_CATALOG_NEW = 'new';

export type LabCatalogStatus = 'all' | 'active' | 'inactive';
export const matchesLabStatus = (isActive: boolean, status: LabCatalogStatus) => status === 'all' || isActive === (status === 'active');

/** Lo que comparten las pantallas del catálogo: la carga, el registro abierto y los cambios sin guardar. */
export function useLabCatalog() {
  const { data: catalog, isLoading, isRefreshing, error: loadError, reload } = useDataLoader((signal) => fetchLabCatalogAdmin({ signal }), EMPTY);
  const guard = useLeaveGuard();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  // Cambia después de guardar o descartar: los editores arrancan de nuevo con lo que hay en el servidor.
  // Actualizar la lista no lo cambia, así no se pierde lo que se está escribiendo.
  const [editorKey, setEditorKey] = React.useState(0);

  const select = (id: string | null) => {
    if (id === selectedId) return;
    guard.leave(() => { setSelectedId(id); setEditorKey((k) => k + 1); });
  };
  const rowSelection = React.useMemo<RowSelectionState>(() => (selectedId && selectedId !== LAB_CATALOG_NEW ? { [selectedId]: true } : {}), [selectedId]);
  const setRowSelection = (updater: React.SetStateAction<RowSelectionState>) => {
    const next = typeof updater === 'function' ? updater(rowSelection) : updater;
    select(Object.keys(next).find((id) => next[id]) ?? null);
  };

  const onReload = async () => {
    // Sin datos nuevos (falló la carga) se conserva lo que se está editando.
    if (await reload()) setEditorKey((k) => k + 1);
  };
  /** `null`: el servidor no dice qué registro quedó; se cierra el editor. */
  const onSaved = async (id: number | null) => {
    // Se guardó, pero sin releerlo el editor quedaría con la versión anterior: se cierra.
    const fresh = await reload();
    setSelectedId(fresh && id != null ? String(id) : null);
    setEditorKey((k) => k + 1);
  };
  const refresh = async () => { await reload(); };

  return {
    catalog, isLoading, isRefreshing, loadError, refresh, guard, selectedId, select, editorKey,
    tableProps: { isLoading, loadError, onRefresh: refresh, isRefreshing, enableSingleRowSelection: true, rowSelection, setRowSelection, onCreate: () => select(LAB_CATALOG_NEW) },
    editorProps: { onClose: () => select(null), onSaved, onReload, onDirtyChange: guard.setDirty },
  };
}
