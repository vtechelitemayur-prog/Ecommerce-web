export const instant = false;

import AdminProductsClient from "./AdminProductsClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";

export default function AdminProductsPage() {
  return (
    <AdminPermissionBoundary permission="products.view">
      <AdminProductsClient />
    </AdminPermissionBoundary>
  );
}
