'use client';

import * as React from 'react';

import { RoutePermissionGuard } from '@/components/auth/RoutePermissionGuard';

import { LAB_REQUESTS_PERMISSIONS } from '@/constants/permissions';

export default function LabCatalogLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoutePermissionGuard requiredPermission={LAB_REQUESTS_PERMISSIONS.CATALOG_MANAGE}>
      <React.Suspense>{children}</React.Suspense>
    </RoutePermissionGuard>
  );
}
