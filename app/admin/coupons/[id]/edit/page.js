export const instant = false;

import { Suspense } from "react";
import AdminCouponFormClient from "@/app/admin/coupons/new/AdminCouponFormClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = { title: "Edit Coupon | Mayur Poshak Admin" };

export default async function AdminEditCouponPage({ params }) {
  const { id } = await params;
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="coupons.edit">
        <AdminCouponFormClient mode="edit" couponId={id} />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
