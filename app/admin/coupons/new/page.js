export const instant = false;

import { Suspense } from "react";
import AdminCouponFormClient from "./AdminCouponFormClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = { title: "Create Coupon | Mayur Poshak Admin" };

export default function AdminNewCouponPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="coupons.create">
        <AdminCouponFormClient mode="create" />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
