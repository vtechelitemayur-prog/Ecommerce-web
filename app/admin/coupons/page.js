export const instant = false;

import { Suspense } from "react";
import AdminCouponsClient from "./AdminCouponsClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = {
  title: "Coupon Management | Mayur Poshak Admin",
};

export default function AdminCouponsPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="coupons.view">
        <AdminCouponsClient />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
