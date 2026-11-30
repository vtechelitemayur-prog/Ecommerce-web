import { Suspense } from "react";
import AdminOrdersClient from "./AdminOrdersClient";

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F5EC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AdminOrdersClient />
    </Suspense>
  );
}
