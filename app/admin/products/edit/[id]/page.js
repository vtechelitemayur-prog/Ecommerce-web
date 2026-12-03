import { Suspense } from "react";
import EditProductClient from "./EditProductClient";
import AdminPermissionBoundary from "@/components/admin/layout/AdminPermissionBoundary";
import { LoadingState } from "@/components/feedback";

export function generateStaticParams() {
  return [{ id: "new" }];
}

export default async function EditProductPage({ params }) {
  const { id } = await params;
  return (
    <Suspense fallback={<LoadingState message="Loading editor..." />}>
      <AdminPermissionBoundary permission="products.edit">
        <EditProductClient productId={id} />
      </AdminPermissionBoundary>
    </Suspense>
  );
}
