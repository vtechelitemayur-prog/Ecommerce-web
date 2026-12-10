export const instant = false;

import AdminCategoriesClient from "./AdminCategoriesClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";

export const metadata = {
  title: "Category Management | Mayur Poshak Admin",
};

export default function AdminCategoriesPage() {
  return (
    <AdminPermissionBoundary permission="categories.view">
      <AdminCategoriesClient />
    </AdminPermissionBoundary>
  );
}
