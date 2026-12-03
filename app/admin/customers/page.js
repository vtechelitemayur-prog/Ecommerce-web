export const instant = false;

import AdminCustomersClient from "./AdminCustomersClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";

export default function AdminCustomersPage() {
  return (
    <AdminPermissionBoundary permission="customers.view">
      <AdminCustomersClient />
    </AdminPermissionBoundary>
  );
}
