export const instant = false;

import { Suspense } from "react";
import AdminReviewAnalyticsClient from "./AdminReviewAnalyticsClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export const metadata = {
  title: "Review Analytics | Mayur Poshak Admin",
  description: "Track customer review trends, star distribution, and product rating leaderboards.",
};

export default function AdminReviewAnalyticsPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <AdminPermissionBoundary permission="reviews.view">
        <AdminReviewAnalyticsClient />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
