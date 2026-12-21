'use client';

import * as React from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';

import { PrivateRoute } from '@/components/auth/PrivateRoute';
import { Dental3dViewer } from '@/components/dental3d/dental3d-viewer';

// Visor dental 3D (módulo aislado). Por ahora lo abre cualquier usuario con sesión: no usa
// códigos de permiso porque crearlos exigiría tocar las tablas de permisos existentes.
export default function Dental3dPage() {
  const params = useParams<{ patientId: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const studyIds = React.useMemo(
    () => (search.get('studies') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    [search],
  );
  return (
    <PrivateRoute>
      {/* Encima del marco de la app (menú y cabecera): el visor usa toda la ventana. */}
      <div className="fixed inset-0 z-[60] bg-background">
        <Dental3dViewer patientId={params.patientId} studyIds={studyIds} onBack={() => router.back()} />
      </div>
    </PrivateRoute>
  );
}
