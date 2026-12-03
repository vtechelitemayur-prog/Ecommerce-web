export const instant = false;

import AdminRolesClient from "./AdminRolesClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";

export default function AdminRolesPage() {
  return (
    <AdminPermissionBoundary permission="roles.view">
      <AdminRolesClient />
    </AdminPermissionBoundary>
  );
}
