import { Suspense } from "react";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Product from "@/models/Product";
import { products as staticProducts } from "@/data/products";
import { serializeProduct, serializeProducts } from "@/utils/serialize";
import ProductDetailClient from "./ProductDetailClient";
import { notFound } from "next/navigation";

export function generateStaticParams() {
  return staticProducts.map((product) => ({
    id: String(product.id),
  }));
}

async function ProductDetailContent({ params }) {
  const { id } = await params;
  let product = null;
  let dbProduct = null;

  try {
    await connectDB();
    const isMongoId = mongoose.Types.ObjectId.isValid(id);
    dbProduct = await Product.findOne(
      isMongoId ? { $or: [{ _id: id }, { slug: id }] } : { slug: id },
    ).lean();

    if (dbProduct) {
      // REQUIREMENT 4: When Admin changes a product status to Draft or Archived,
      // hide it from public product listing and product detail pages.
      if (dbProduct.status !== "active") {
        notFound();
      }

      product = serializeProduct(dbProduct);
    }
  } catch (err) {
    if (err?.digest === "NEXT_PRERENDER_INTERRUPTED") throw err;
    // If DB is offline or in build environment, fallback seamlessly
  }

  // Fallback to static catalog by numeric ID or slug match ONLY if not in DB
  if (!product && !dbProduct) {
    const numericId = parseInt(id, 10);
    const foundStatic = staticProducts.find(
      (p) => p.id === numericId || p.slug === id,
    );
    if (foundStatic) {
      product = serializeProduct(foundStatic);
    }
  }

  if (!product) {
    notFound();
  }

  // Fetch live active related products in the same category from MongoDB
  let relatedProducts = [];
  try {
    const isMongoId = mongoose.Types.ObjectId.isValid(
      product._id || product.id,
    );
    const relatedQuery = {
      category: product.category,
      status: "active",
      ...(isMongoId ? { _id: { $ne: product._id || product.id } } : {}),
    };
    const rawRelated = await Product.find(relatedQuery).limit(4).lean();
    if (rawRelated && rawRelated.length > 0) {
      relatedProducts = serializeProducts(rawRelated);
    }
  } catch (err) {}

  return (
    <ProductDetailClient product={product} relatedProducts={relatedProducts} />
  );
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
