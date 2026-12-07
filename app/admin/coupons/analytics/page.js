export const instant = false;

import { Suspense } from "react";
import AdminCouponAnalyticsClient from "./AdminCouponAnalyticsClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = { title: "Coupon Analytics | Mayur Poshak Admin" };

export default function AdminCouponAnalyticsPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="coupons.view">
        <AdminCouponAnalyticsClient />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
