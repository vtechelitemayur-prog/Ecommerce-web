export const instant = false;

import { Suspense } from "react";
import AdminDashboardClient from "./AdminDashboardClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { DashboardSkeleton } from "@/components/ui";

export const metadata = {
  title: "Admin Dashboard | Mayur Poshak",
  description: "Overview of store sales, recent customer orders, catalog inventory, and operations.",
};

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AdminPermissionBoundary
        permission="dashboard.view"
        fallbackToLanding
      >
        <AdminDashboardClient />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
