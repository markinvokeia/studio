'use client';

import * as React from 'react';

import { usePermissions } from '@/hooks/usePermissions';
import { clinicalLoaders } from '@/lib/dental3d/clinical-api';
import { getErrorMessage } from '@/lib/error-utils';

import type { ClinicalModule, ClinicalRecord } from '@/lib/dental3d/clinical';
import { AESTHETIC_RECORD_PERMISSIONS, CLINICAL_HISTORY_PERMISSIONS, PERIO_RECORD_PERMISSIONS } from '@/constants/permissions';

const PERMISSION: Record<ClinicalModule, { view: string; register: string }> = {
  odontogram: { view: CLINICAL_HISTORY_PERMISSIONS.ODONTOGRAM_VIEW, register: CLINICAL_HISTORY_PERMISSIONS.ODONTOGRAM_REGISTER_SESSION },
  perio: { view: PERIO_RECORD_PERMISSIONS.VIEW, register: PERIO_RECORD_PERMISSIONS.REGISTER_SESSION },
  aesthetic: { view: AESTHETIC_RECORD_PERMISSIONS.VIEW, register: AESTHETIC_RECORD_PERMISSIONS.REGISTER_SESSION },
};
const MODULES = Object.keys(PERMISSION) as ClinicalModule[];

export interface ModuleState {
  loading: boolean;
  error: string | null;
  canView: boolean;
  canRegister: boolean;
}

/** Los tres registros del paciente, cada uno con su permiso, su carga y su error. */
export function useClinicalData(patientId: string, readOnly: boolean) {
  const { hasPermission, isLoading } = usePermissions();
  const [record, setRecord] = React.useState<ClinicalRecord>({ odontograms: [], perio: [], aesthetic: [] });
  const [status, setStatus] = React.useState<Partial<Record<ClinicalModule, { loading: boolean; error: string | null }>>>({});
  // Cada carga lleva un turno: una respuesta vieja (de otro paciente o de antes de guardar) no pisa a la nueva
  const turn = React.useRef<Record<ClinicalModule, number>>({ odontogram: 0, perio: 0, aesthetic: 0 });

  const reload = React.useCallback(async (module: ClinicalModule) => {
    const mine = ++turn.current[module];
    setStatus((s) => ({ ...s, [module]: { loading: true, error: null } }));
    try {
      const list = await clinicalLoaders[module](patientId);
      if (turn.current[module] !== mine) return;
      setRecord((r) => ({ ...r, [module === 'odontogram' ? 'odontograms' : module]: list }));
      setStatus((s) => ({ ...s, [module]: { loading: false, error: null } }));
    } catch (e) {
      if (turn.current[module] === mine) setStatus((s) => ({ ...s, [module]: { loading: false, error: getErrorMessage(e) } }));
    }
  }, [patientId]);

  const viewable = isLoading ? '' : MODULES.filter((m) => hasPermission(PERMISSION[m].view)).join(',');
  React.useEffect(() => {
    const turns = turn.current;
    setRecord({ odontograms: [], perio: [], aesthetic: [] });
    for (const m of viewable.split(',').filter(Boolean)) void reload(m as ClinicalModule);
    return () => { for (const m of MODULES) turns[m] += 1; };
  }, [reload, viewable]);

  const modules = Object.fromEntries(MODULES.map((m) => {
    const canView = viewable.split(',').includes(m);
    return [m, { loading: status[m]?.loading ?? canView, error: status[m]?.error ?? null, canView,
      canRegister: canView && !readOnly && hasPermission(PERMISSION[m].register) }];
  })) as Record<ClinicalModule, ModuleState>;

  return { record, modules, reload };
}
