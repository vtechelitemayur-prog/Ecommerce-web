export const instant = false;

import { Suspense } from "react";
import AdminOrderDetailClient from "./AdminOrderDetailClient";

export const metadata = {
  title: "Order Details | Admin | Mayur Poshak",
  description: "View and manage order details, items, payment and fulfillment status.",
};

export default async function AdminOrderDetailPage({ params }) {
  const resolvedParams = await params;
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F5EC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AdminOrderDetailClient params={resolvedParams} />
    </Suspense>
  );
}
