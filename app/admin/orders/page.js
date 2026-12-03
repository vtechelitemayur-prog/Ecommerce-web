export const instant = false;

import { Suspense } from "react";
import AdminOrdersClient from "./AdminOrdersClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="orders.view">
        <AdminOrdersClient />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
