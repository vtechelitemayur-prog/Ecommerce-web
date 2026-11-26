import { Suspense } from "react";
import { products } from "@/data/products";
import ProductDetailClient from "./ProductDetailClient";
import { notFound } from "next/navigation";

export function generateStaticParams() {
  return products.map((product) => ({
    id: String(product.id),
  }));
}

async function ProductDetailContent({ params }) {
  const { id } = await params;
  const productId = parseInt(id, 10);
  const product = products.find((p) => p.id === productId);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} />;
}

function ProductDetailSkeleton() {
  return (
    <div className="min-h-screen bg-[#F7F5EC] py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto animate-pulse">
      <div className="h-4 bg-[#EAE6D8] rounded w-40 mb-6" />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-10">
        <div className="md:col-span-5 flex justify-center">
          <div className="w-full max-w-[340px] aspect-[4/5] bg-[#EAE6D8] rounded-2xl" />
        </div>
        <div className="md:col-span-7 space-y-4">
          <div className="h-4 bg-[#EAE6D8] rounded w-24" />
          <div className="h-8 bg-[#EAE6D8] rounded w-3/4" />
          <div className="h-6 bg-[#EAE6D8] rounded w-1/4" />
          <div className="h-24 bg-[#EAE6D8] rounded w-full" />
          <div className="h-12 bg-[#EAE6D8] rounded-xl w-full" />
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage({ params }) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
