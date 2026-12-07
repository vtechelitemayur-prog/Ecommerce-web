export const instant = false;

import { Suspense } from "react";
import AdminCouponDetailClient from "./AdminCouponDetailClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = { title: "Coupon Details | Mayur Poshak Admin" };

export default async function AdminCouponDetailPage({ params }) {
  const { id } = await params;
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="coupons.view">
        <AdminCouponDetailClient couponId={id} />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
