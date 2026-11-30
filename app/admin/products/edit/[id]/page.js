import { Suspense } from "react";
import EditProductClient from "./EditProductClient";
import { Loader2 } from "lucide-react";

export function generateStaticParams() {
  return [{ id: "new" }];
}

function EditProductSkeleton() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC]">
      <div className="text-center space-y-3">
        <Loader2 className="w-8 h-8 text-[#606B45] animate-spin mx-auto" />
        <p className="text-xs text-[#77796D]">Loading editor...</p>
      </div>
    </div>
  );
}

export default async function EditProductPage({ params }) {
  const { id } = await params;
  return (
    <Suspense fallback={<EditProductSkeleton />}>
      <EditProductClient productId={id} />
    </Suspense>
  );
}
