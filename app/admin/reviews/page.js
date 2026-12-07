export const instant = false;

import { Suspense } from "react";
import AdminReviewsClient from "./AdminReviewsClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = {
  title: "Reviews Management | Mayur Poshak Admin",
  description: "Moderate customer reviews, inspect verified purchases, and manage ratings.",
};

export default function AdminReviewsPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="reviews.view">
        <AdminReviewsClient />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
