export const instant = false;

import { Suspense } from "react";
import AdminOrderDetailClient from "./AdminOrderDetailClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = {
  title: "Order Details | Admin | Mayur Poshak",
  description:
    "View and manage order details, items, payment and fulfillment status.",
};

export default async function AdminOrderDetailPage({ params }) {
  const resolvedParams = await params;
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="orders.view">
        <AdminOrderDetailClient params={resolvedParams} />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
