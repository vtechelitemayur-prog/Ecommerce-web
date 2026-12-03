export const instant = false;

import AdminUsersClient from "./AdminUsersClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";

export default function AdminUsersPage() {
  return (
    <AdminPermissionBoundary permission="users.view">
      <AdminUsersClient />
    </AdminPermissionBoundary>
  );
}
