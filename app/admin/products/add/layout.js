import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";

export default function AddProductLayout({ children }) {
  return (
    <AdminPermissionBoundary permission="products.create">
      {children}
    </AdminPermissionBoundary>
  );
}
