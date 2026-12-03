export const instant = false;

import AdminPermissionsClient from "./AdminPermissionsClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";

export default function AdminPermissionsPage() {
  return (
    <AdminPermissionBoundary permission="roles.edit">
      <AdminPermissionsClient />
    </AdminPermissionBoundary>
  );
}
