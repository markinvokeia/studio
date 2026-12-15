'use client';

import * as React from 'react';

import { RoutePermissionGuard } from '@/components/auth/RoutePermissionGuard';

import { LAB_WORK_ORDERS_PERMISSIONS } from '@/constants/permissions';

export default function LabWorkOrdersLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoutePermissionGuard requiredPermission={LAB_WORK_ORDERS_PERMISSIONS.VIEW_MENU}>
      <React.Suspense>{children}</React.Suspense>
    </RoutePermissionGuard>
  );
}
