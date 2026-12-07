export const instant = false;

import { Suspense } from "react";
import AdminRedemptionsClient from "./AdminRedemptionsClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = { title: "Redemptions | Mayur Poshak Admin" };

export default function AdminRedemptionsPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="coupons.view">
        <AdminRedemptionsClient />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
